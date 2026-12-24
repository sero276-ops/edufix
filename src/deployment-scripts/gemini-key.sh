#!/usr/bin/env bash
# Меняет ключ Gemini на работающем сайте: src/deployment-scripts/gemini-key.sh prod
# Спрашивает ключ, проверяет его настоящим запросом к Gemini и записывает в Parameter Store.
# deploy.sh берёт отсюда функцию ask_gemini_key: с неверным ключом сайт откроется, но ИИ будет молчать.
set -euo pipefail

ask_gemini_key() { # результат в переменной GEMINI_KEY
  local answer url=https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent
  while :; do
    read -rsp "Ключ Gemini API (на экране не виден): " GEMINI_KEY
    echo
    GEMINI_KEY="$(tr -d '[:space:]' <<<"$GEMINI_KEY")"
    answer="$(curl -sS -m 30 -H "x-goog-api-key: $GEMINI_KEY" -H 'Content-Type: application/json' \
      -d '{"contents":[{"role":"user","parts":[{"text":"2+2=?"}]}],"generationConfig":{"maxOutputTokens":2048,"thinkingConfig":{"thinkingLevel":"low"}}}' "$url" || true)"
    if grep -q '"candidates"' <<<"$answer"; then echo "Gemini отвечает, ключ подходит"; return; fi
    echo "Google не принял ключ: $(sed -nE 's/.*"message": *"([^"]*)".*/\1/p' <<<"$answer" | head -n 1)"
    echo "Скопируйте ключ заново: https://aistudio.google.com/apikey. В нём ${#GEMINI_KEY} символов, а у настоящего обычно 39 и больше."
  done
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  case "${1:-}" in dev | prod) ;; *) echo "Использование: $0 dev|prod" >&2; exit 1 ;; esac
  ask_gemini_key
  aws ssm put-parameter --region us-east-1 --name "/edufix/$1/gemini-api-key" --type SecureString --overwrite \
    --value "$GEMINI_KEY" --query Version --output text > /dev/null
  echo "Ключ записан. Сайт начнёт им пользоваться в течение 10 минут."
fi
