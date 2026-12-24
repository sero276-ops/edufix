#!/usr/bin/env bash
# Создаёт таблицы, тесты и роль приложения в Aurora DSQL. Запускать повторно безопасно.
# Нужны AWS CLI и psql 14+. Окружение берётся из уже настроенного terraform init.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SQL="$ROOT/src/application-code/backend/src/main/resources"
REGION="${AWS_REGION:-us-east-1}"

HOST="$(terraform -chdir="$ROOT/terraform" output -raw database_endpoint)"
ROLE_ARN="$(terraform -chdir="$ROOT/terraform" output -raw lambda_role_arn)"

# Пароля у базы нет: администратор входит с токеном на 15 минут
PGPASSWORD="$(aws dsql generate-db-connect-admin-auth-token --hostname "$HOST" --region "$REGION" --expires-in 900)"
export PGPASSWORD PGSSLMODE=require

run() { psql -h "$HOST" -U admin -d postgres -v ON_ERROR_STOP=1 -q "$@"; }
exists() { [ "$(run -At -c "$1")" = "1" ]; }

echo "Таблицы и тесты"
run -f "$SQL/schema.sql" -f "$SQL/data.sql"

echo "Роль edufix_app: читает и пишет строки, но не меняет таблицы"
exists "SELECT 1 FROM pg_roles WHERE rolname = 'edufix_app'" || run -c "CREATE ROLE edufix_app WITH LOGIN"
case "$(run -At -c "SELECT * FROM sys.iam_pg_role_mappings")" in
  *"$ROLE_ARN"*) ;;
  *) run -c "AWS IAM GRANT edufix_app TO '$ROLE_ARN'" ;;
esac
# Схема public видна всем ролям и так, а GRANT USAGE на неё DSQL запрещает: это системный объект
for table in $(run -At -c "SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r'"); do
  run -c "GRANT SELECT, INSERT, UPDATE ON $table TO edufix_app"
done

echo "Тестов в базе: $(run -At -c 'SELECT count(*) FROM tests')"
