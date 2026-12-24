#!/usr/bin/env bash
# Удаляет окружение вместе с базой: src/deployment-scripts/destroy.sh dev you@example.com
# Бакет со state и хранилище образов остаются. Весь проект целиком: gcloud projects delete PROJECT_ID
set -euo pipefail
# shellcheck source=common.sh
source "$(dirname "$0")/common.sh"
ENVIRONMENT="${1:-}" EMAIL="${2:-}"
case "$ENVIRONMENT" in dev | prod) ;; *) fail "запуск: $0 dev|prod почта" ;; esac
[ -n "$EMAIL" ] || fail "укажите ту же почту, что при развёртывании"
need gcloud curl unzip
use_terraform
use_project
use_tfvars "$ENVIRONMENT" "$EMAIL"
use_token
export TF_VAR_gemini_api_key=unused TF_VAR_image_tag=unused
tf_init "$ENVIRONMENT" > /dev/null
terraform -chdir="$TF" destroy -var-file="envs/$ENVIRONMENT.tfvars"
