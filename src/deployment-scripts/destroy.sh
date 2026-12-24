#!/usr/bin/env bash
# Удаляет все ресурсы окружения: ./destroy.sh dev you@example.com
# Базу вернуть нельзя. Бакет со state остаётся.
set -euo pipefail
ENVIRONMENT="${1:-}"
EMAIL="${2:-${TF_VAR_alert_email:-}}"
case "$ENVIRONMENT" in dev | prod) ;; *) echo "Использование: $0 dev|prod почта" >&2; exit 1 ;; esac
[ -n "$EMAIL" ] || { echo "Укажите почту, с которой разворачивали: $0 $ENVIRONMENT you@example.com" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
export TF_VAR_gemini_api_key=unused TF_VAR_alert_email="$EMAIL"

terraform -chdir="$ROOT/terraform" init -input=false -reconfigure \
  -backend-config="envs/$ENVIRONMENT.s3.tfbackend" -backend-config="bucket=edufix-tfstate-$ACCOUNT"
terraform -chdir="$ROOT/terraform" destroy -var-file="envs/$ENVIRONMENT.tfvars"
