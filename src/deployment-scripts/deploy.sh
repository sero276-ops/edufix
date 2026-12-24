#!/usr/bin/env bash
# Полное развёртывание одной командой: src/deployment-scripts/deploy.sh prod you@example.com
# Проще всего запускать в Google Cloud Shell: там уже выполнен вход и есть gcloud и Docker.
# Повторный запуск обновляет сайт. Новый ключ Gemini: добавьте в конце --new-key.
set -euo pipefail
# shellcheck source=common.sh
source "$(dirname "$0")/common.sh"

ENVIRONMENT="${1:-}" EMAIL="${2:-}" NEW_KEY="${3:-}"
case "$ENVIRONMENT" in dev | prod) ;; *) fail "запуск: $0 dev|prod почта" ;; esac
[[ "$EMAIL" == *@*.* ]] || fail "укажите почту для оповещений: $0 $ENVIRONMENT you@example.com"
started=$SECONDS

step "1/7 Проверка инструментов"
need gcloud docker curl unzip git
use_terraform
use_project

step "2/7 Проект Google Cloud"
if ! gcloud projects describe "$PROJECT_ID" > /dev/null 2>&1; then
  gcloud projects create "$PROJECT_ID" --name=EduFix
fi
gcloud config set project "$PROJECT_ID" > /dev/null 2>&1
if [ "$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingEnabled)')" != True ]; then
  billing="$(gcloud billing accounts list --filter=open=true --format='value(name.basename())' --limit=1)"
  [ -n "$billing" ] || fail "нет платёжного аккаунта. Включите бесплатный период: https://cloud.google.com/free"
  gcloud billing projects link "$PROJECT_ID" --billing-account="$billing" > /dev/null
fi
gcloud services enable run.googleapis.com compute.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com monitoring.googleapis.com logging.googleapis.com iam.googleapis.com \
  cloudresourcemanager.googleapis.com cloudbilling.googleapis.com billingbudgets.googleapis.com storage.googleapis.com
use_tfvars "$ENVIRONMENT" "$EMAIL"
use_token

step "3/7 Бакет для state и хранилище образов"
if gcloud storage buckets describe "gs://$PROJECT_ID-tfstate" > /dev/null 2>&1; then
  echo "Уже есть"
else
  terraform -chdir="$TF/bootstrap" init -input=false > /dev/null
  patiently terraform -chdir="$TF/bootstrap" apply -input=false -auto-approve || fail "не удалось создать бакет для state"
fi

step "4/7 Ключ Gemini"
secret="edufix-$ENVIRONMENT-gemini-key"
version="$(gcloud secrets versions list "$secret" --filter=state=ENABLED --limit=1 --format='value(name.basename())' 2> /dev/null || true)"
if [ -n "$version" ] && [ "$NEW_KEY" != --new-key ]; then
  echo "Уже сохранён в Secret Manager"
  export TF_VAR_gemini_api_key=unchanged TF_VAR_gemini_key_version="$version"
else
  while :; do
    read -rsp "Вставьте ключ Gemini и нажмите Enter (на экране он не появится): " TF_VAR_gemini_api_key
    echo
    code="$(curl -sS -o /dev/null -w '%{http_code}' -H "x-goog-api-key: $TF_VAR_gemini_api_key" \
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite' || true)"
    [ "$code" = 200 ] && break
    echo "Google не принял ключ (код $code). Скопируйте его заново на https://aistudio.google.com/apikey"
  done
  export TF_VAR_gemini_api_key TF_VAR_gemini_key_version="$((${version:-0} + 1))"
fi

step "5/7 Сборка образов"
registry="$REGION-docker.pkg.dev/$PROJECT_ID/edufix"
tag="$(git -C "$ROOT" rev-parse --short HEAD)"
[ -z "$(git -C "$ROOT" status --porcelain -- src/application-code)" ] || tag="$tag-$(date +%m%d%H%M)"
export TF_VAR_image_tag="$tag"
gcloud auth configure-docker "$REGION-docker.pkg.dev" > /dev/null 2>&1
for part in backend:api frontend:web; do
  image="$registry/${part#*:}:$tag"
  if docker manifest inspect "$image" > /dev/null 2>&1; then
    echo "Уже собран: ${part#*:}:$tag"
  else
    docker build --platform linux/amd64 -t "$image" "$ROOT/src/application-code/${part%:*}"
    docker push -q "$image"
  fi
done

step "6/7 Инфраструктура"
use_token
mkdir -p "$RESULTS"
tf_init "$ENVIRONMENT" > /dev/null
# План первого запуска нужен для отчёта, поэтому следующие запуски его не перезаписывают
plan="$RESULTS/terraform-plan-$ENVIRONMENT.txt"
[ ! -s "$plan" ] || plan="$RESULTS/terraform-plan-$ENVIRONMENT-$(date +%m%d-%H%M).txt"
make_plan() { terraform -chdir="$TF" plan -input=false -no-color -var-file="envs/$ENVIRONMENT.tfvars" > "$plan"; }
make_changes() { terraform -chdir="$TF" apply -input=false -auto-approve -var-file="envs/$ENVIRONMENT.tfvars"; }
patiently make_plan || fail "не получилось составить план"
echo "Подробный план: ${plan#"$ROOT"/}"
if grep -q '^No changes' "$plan"; then
  echo "Инфраструктура не изменилась"
else
  grep -E '^  # ' "$plan" | sed 's/^  # /  /'
  grep '^Plan:' "$plan"
  read -rp "Применить эти изменения? Введите yes: " answer
  [ "$answer" = yes ] || fail "отменено, ничего не изменилось"
  patiently make_changes || fail "Terraform остановился с ошибкой. Запустите скрипт ещё раз: он продолжит с того же места"
fi

step "7/7 Проверка"
url="$(terraform -chdir="$TF" output -raw site_url)"
echo "$url" > "$RESULTS/site-url.txt"
echo "Жду базу: первый запуск машины занимает пару минут"
for _ in $(seq 40); do
  [ "$(curl -s -o /dev/null -m 30 -w '%{http_code}' "$url/api/tests")" = 200 ] && break
  sleep 6
done
"$SCRIPTS/smoke-test.sh" "$url"
echo "Заняло минут: $(((SECONDS - started + 59) / 60))" | tee -a "$RESULTS/deploy-time.txt"
echo
echo "Сайт: $url"
