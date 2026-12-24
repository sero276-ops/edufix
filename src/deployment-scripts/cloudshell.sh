#!/usr/bin/env bash
# Развёртывание из браузера, через AWS CloudShell: на компьютер ничего не ставим, ключи доступа не создаём.
#
#   git clone https://github.com/sero276-ops/edufix.git /tmp/edufix && cd /tmp/edufix
#   src/deployment-scripts/cloudshell.sh prod you@example.com   # развернуть
#   src/deployment-scripts/cloudshell.sh check                  # проверить, замерить, собрать ответы ИИ
#   src/deployment-scripts/cloudshell.sh finish                 # ресурсы созданы, а база или сайт нет: доделать
#
# В CloudShell есть AWS CLI, Java 21, Node.js и psql, не хватает только Terraform.
# Домашняя папка там 1 ГБ, поэтому собираем в /tmp, а результаты копируем в ~/edufix-results.
set -euo pipefail
TERRAFORM_VERSION=1.16.5
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPTS="$ROOT/src/deployment-scripts"
TOOLS="${EDUFIX_TOOLS:-/tmp/edufix-tools}"
RESULTS="$HOME/edufix-results"
mkdir -p "$TOOLS/bin" "$RESULTS"
export PATH="$TOOLS/node/node_modules/.bin:$TOOLS/bin:$PATH"
export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1
export npm_config_cache="$TOOLS/npm" MAVEN_USER_HOME="$TOOLS/m2" MAVEN_ARGS="-Dmaven.repo.local=$TOOLS/m2/repository"

# В CloudShell Terraform может не быть или он может быть старым
terraform_is_new() {
  local current
  current="$(terraform version -json 2>/dev/null | sed -nE 's/.*"terraform_version": *"([^"]+)".*/\1/p')"
  [ -n "$current" ] && [ "$(printf '%s\n' 1.16.0 "$current" | sort -V | head -n 1)" = 1.16.0 ]
}

install_terraform() {
  local arch base file
  case "$(uname -m)" in aarch64 | arm64) arch=arm64 ;; *) arch=amd64 ;; esac
  base="${TERRAFORM_MIRROR:-https://releases.hashicorp.com/terraform}/$TERRAFORM_VERSION"
  file="terraform_${TERRAFORM_VERSION}_linux_$arch.zip"
  echo "Ставлю Terraform $TERRAFORM_VERSION"
  cd "$TOOLS"
  curl -fsSLO "$base/$file"
  curl -fsSL "$base/terraform_${TERRAFORM_VERSION}_SHA256SUMS" | grep " $file\$" | sha256sum -c --quiet -
  unzip -qo "$file" terraform -d bin
  rm "$file"
  hash -r
  cd "$ROOT"
}

node_is_new() { node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) || (a === 20 && b >= 19) ? 0 : 1)' 2>/dev/null; }

install_tools() {
  terraform_is_new || install_terraform
  command -v javac >/dev/null || sudo dnf install -y -q java-21-amazon-corretto-devel
  node_is_new || { echo "Ставлю Node.js 24"; npm install --silent --no-audit --no-fund --prefix "$TOOLS/node" node@24; }
}

save() {
  terraform -chdir="$ROOT/terraform" output -raw site_url > "$RESULTS/site-url.txt"
  cp "$ROOT"/dist/terraform-plan-*.txt "$RESULTS/"
}

deploy() {
  install_tools
  local start=$SECONDS
  "$SCRIPTS/deploy.sh" "$@"
  save
  echo "Заняло минут: $(((SECONDS - start + 59) / 60))" | tee -a "$RESULTS/deploy-time.txt"
}

finish() {
  install_tools
  save
  "$SCRIPTS/init-db.sh"
  "$SCRIPTS/deploy-frontend.sh"
  "$SCRIPTS/smoke-test.sh" "$(cat "$RESULTS/site-url.txt")"
  echo
  echo "Сайт: $(cat "$RESULTS/site-url.txt")"
}

check() {
  local url="${1:-$(cat "$RESULTS/site-url.txt")}"
  python3 -m pip install -q --target "$TOOLS/py" "pytest>=8" "requests>=2.32"
  export PYTHONPATH="$TOOLS/py" PYTHONDONTWRITEBYTECODE=1
  cd "$ROOT"
  # Тест может упасть, но остальные проверки всё равно нужны, поэтому ошибки не прерывают скрипт
  "$SCRIPTS/smoke-test.sh" "$url" | tee "$RESULTS/smoke-test.txt" || true
  BASE_URL="$url" python3 -m pytest -q -p no:cacheprovider tests/api | tee "$RESULTS/api-tests.txt" || true
  python3 tests/load/measure.py "$url" | tee "$RESULTS/load.txt" || true
  python3 tests/ai-eval/run_eval.py "$url" | tee "$RESULTS/ai-eval.txt" || true
  cp tests/results/* "$RESULTS/" 2>/dev/null || true
}

case "${1:-}" in
  dev | prod) deploy "$@" ;;
  check) check "${2:-}" ;;
  finish) finish ;;
  *) sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
(cd "$HOME" && rm -f edufix-results.zip && zip -qr edufix-results.zip edufix-results)
echo
echo "Скачать результаты: Actions → Download file, путь $HOME/edufix-results.zip"
ls -1 "$RESULTS"
