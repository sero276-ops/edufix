#!/usr/bin/env bash
# Полное развёртывание одной командой: ./deploy.sh prod you@example.com
# Нужны: AWS CLI (aws sts get-caller-identity работает), Terraform 1.16+, JDK 21, Node.js 20.19+, psql, zip.
set -euo pipefail
ENVIRONMENT="${1:-}"
EMAIL="${2:-${TF_VAR_alert_email:-}}"
case "$ENVIRONMENT" in dev | prod) ;; *) echo "Использование: $0 dev|prod почта" >&2; exit 1 ;; esac
[ -n "$EMAIL" ] || { echo "Укажите почту для алертов: $0 $ENVIRONMENT you@example.com" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPTS="$ROOT/src/deployment-scripts"
TF="$ROOT/terraform"
step() { printf '\n== %s\n' "$1"; }

step "Проверка инструментов"
for tool in aws terraform java node npm psql zip curl; do
  command -v "$tool" >/dev/null || { echo "Не найдено: $tool. Как поставить: docs/setup-guide.md, шаг 1" >&2; exit 1; }
done
ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
BUCKET="edufix-tfstate-$ACCOUNT"

if aws ssm get-parameter --region "${AWS_REGION:-us-east-1}" --name "/edufix/$ENVIRONMENT/gemini-api-key" > /dev/null 2>&1; then
  echo "Ключ Gemini уже сохранён. Сменить его: src/deployment-scripts/gemini-key.sh $ENVIRONMENT"
  TF_VAR_gemini_api_key=unchanged
elif [ -z "${TF_VAR_gemini_api_key:-}" ]; then
  # shellcheck source=gemini-key.sh
  source "$SCRIPTS/gemini-key.sh"
  ask_gemini_key
  TF_VAR_gemini_api_key="$GEMINI_KEY"
fi
export TF_VAR_gemini_api_key TF_VAR_alert_email="$EMAIL"

step "1/6 Бакет для state"
if aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  echo "Уже есть: $BUCKET"
else
  terraform -chdir="$TF/bootstrap" init -input=false
  terraform -chdir="$TF/bootstrap" apply -input=false -auto-approve
fi

step "2/6 Сборка бэкенда"
"$SCRIPTS/build-backend.sh"

step "3/6 Инфраструктура"
terraform -chdir="$TF" init -input=false -reconfigure \
  -backend-config="envs/$ENVIRONMENT.s3.tfbackend" -backend-config="bucket=$BUCKET"
# План первого запуска нужен для отчёта, поэтому следующие запуски его не перезаписывают
PLAN="dist/terraform-plan-$ENVIRONMENT.txt"
[ ! -s "$ROOT/$PLAN" ] || PLAN="dist/terraform-plan-$ENVIRONMENT-$(date +%m%d-%H%M).txt"
terraform -chdir="$TF" plan -input=false -no-color -var-file="envs/$ENVIRONMENT.tfvars" > "$ROOT/$PLAN"
echo "План сохранён: $PLAN"
terraform -chdir="$TF" apply -var-file="envs/$ENVIRONMENT.tfvars"

step "4/6 База данных"
"$SCRIPTS/init-db.sh"

step "5/6 Сайт"
"$SCRIPTS/deploy-frontend.sh"

step "6/6 Проверка"
URL="$(terraform -chdir="$TF" output -raw site_url)"
"$SCRIPTS/smoke-test.sh" "$URL"
echo
echo "Сайт: $URL"
echo "Подтвердите подписку на алерты по ссылке из письма AWS."
