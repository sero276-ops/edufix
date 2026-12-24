# shellcheck shell=bash disable=SC2034
# Общая часть скриптов: проект, вход в Google Cloud и Terraform. Подключается через source, сама не запускается.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPTS="$ROOT/src/deployment-scripts"
TF="$ROOT/terraform"
RESULTS="$ROOT/dist"
TERRAFORM_VERSION=1.16.5
export REGION="${REGION:-us-east1}"
export CLOUDSDK_CORE_DISABLE_PROMPTS=1

step() { printf '\n== %s\n' "$1"; }
fail() { echo "Ошибка: $*" >&2; exit 1; }
need() { for t in "$@"; do command -v "$t" > /dev/null || fail "не найдена программа $t. Как поставить: docs/setup-guide.md"; done; }

# На старых macOS вместо sha256sum есть shasum
sha256() { if command -v sha256sum > /dev/null; then sha256sum "$@"; else shasum -a 256 "$@"; fi; }

# Google включает новые API и права не сразу. Ошибка из-за этого проходит сама, поэтому пробуем три раза
patiently() {
  local attempt
  for attempt in 1 2 3; do
    "$@" && return 0
    [ "$attempt" = 3 ] || { echo "Google ещё применяет настройки. Повторю через 40 секунд"; sleep 40; use_token; }
  done
  return 1
}

# Проект: из переменной PROJECT_ID или свой постоянный, вычисленный из почты аккаунта
use_project() {
  local account
  account="$(gcloud config get-value account 2> /dev/null)"
  [ -n "$account" ] && [ "$account" != "(unset)" ] || fail "нет входа в Google Cloud. Выполните: gcloud auth login"
  export PROJECT_ID="${PROJECT_ID:-edufix-$(printf '%s' "$account" | sha256 | cut -c1-8)}"
  echo "Аккаунт: $account, проект: $PROJECT_ID"
}

# Terraform берёт токен gcloud: отдельный вход не нужен, токен живёт час
use_token() {
  GOOGLE_OAUTH_ACCESS_TOKEN="$(gcloud auth print-access-token)"
  export GOOGLE_OAUTH_ACCESS_TOKEN
}

version_ok() { [ "$(printf '%s\n' "$2" "$1" | sort -V | head -n 1)" = "$2" ]; }

# В Cloud Shell Terraform есть, но может быть старым. Нужную версию ставим в свою папку и проверяем контрольную сумму
use_terraform() {
  local bin="$HOME/.edufix/bin" current arch os base file
  export PATH="$bin:$PATH"
  current="$(terraform version -json 2> /dev/null | sed -nE 's/.*"terraform_version": *"([^"]+)".*/\1/p')"
  if [ -n "$current" ] && version_ok "$current" 1.16.0; then return; fi
  echo "Ставлю Terraform $TERRAFORM_VERSION"
  case "$(uname -m)" in aarch64 | arm64) arch=arm64 ;; *) arch=amd64 ;; esac
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  base="${TERRAFORM_MIRROR:-https://releases.hashicorp.com/terraform}/$TERRAFORM_VERSION"
  file="terraform_${TERRAFORM_VERSION}_${os}_$arch.zip"
  mkdir -p "$bin"
  (
    cd "$bin"
    curl -fsSLO "$base/$file"
    curl -fsSL "$base/terraform_${TERRAFORM_VERSION}_SHA256SUMS" | grep " $file\$" | sha256 -c --quiet - || { rm -f "$file"; exit 1; }
    unzip -qo "$file" terraform
    rm "$file"
  ) || fail "не удалось поставить Terraform"
  hash -r
}

# Переменные, которые нужны и plan, и destroy
use_tfvars() { # окружение, почта
  export TF_VAR_project_id="$PROJECT_ID" TF_VAR_region="$REGION" TF_VAR_alert_email="$2"
  TF_VAR_billing_account="$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingAccountName.basename())')"
  export TF_VAR_billing_account
  [ -n "$TF_VAR_billing_account" ] || fail "к проекту $PROJECT_ID не привязан платёжный аккаунт"
}

tf_init() { # окружение
  terraform -chdir="$TF" init -input=false -reconfigure \
    -backend-config="envs/$1.gcs.tfbackend" -backend-config="bucket=$PROJECT_ID-tfstate"
}
