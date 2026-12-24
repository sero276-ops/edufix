#!/usr/bin/env bash
# Быстрая проверка развёрнутого сайта: ./smoke-test.sh https://edufix-prod-web-xxxx.run.app
set -euo pipefail
URL="${1:?Укажите адрес сайта}"
URL="${URL%/}"
fail=0

check() { # название, путь, что должно быть в ответе
  local out code time body
  out="$(curl -sS -m 40 -H 'X-Guest-Id: 00000000-0000-4000-8000-000000000001' -w '\n%{http_code} %{time_total}' "$URL$2")" || out=$'\n000 0'
  read -r code time <<<"$(tail -n 1 <<<"$out")"
  body="$(sed '$d' <<<"$out")"
  if [ "$code" = 200 ] && grep -q "$3" <<<"$body"; then
    printf 'ОК      %-28s %s c\n' "$1" "$time"
  else
    printf 'ОШИБКА  %-28s код %s: %.120s\n' "$1" "$code" "$body"
    fail=1
  fi
}

check "Главная страница" "/" "EduFix"
check "Прямая ссылка на страницу" "/tests" "EduFix"
check "API отвечает" "/api/ping" '"ok"'
check "База данных отвечает" "/api/tests" "linear_equations"
check "Пользователь создаётся" "/api/progress/errors-by-topic" "\["
exit $fail
