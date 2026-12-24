#!/usr/bin/env bash
# Проверяет развёрнутый сайт и собирает числа для отчёта: src/deployment-scripts/check.sh [адрес]
# Тесты API, замер скорости и ответы ИИ на 30 запросов. Занимает около 10 минут, результаты в dist/.
set -euo pipefail
# shellcheck source=common.sh
source "$(dirname "$0")/common.sh"
need python3
[ -n "${1:-}" ] || [ -s "$RESULTS/site-url.txt" ] || fail "укажите адрес сайта: $0 https://..."
URL="${1:-$(cat "$RESULTS/site-url.txt")}"
LIBS="$HOME/.edufix/py"
python3 -m pip install -q --target "$LIBS" "pytest>=8" "requests>=2.32"
export PYTHONPATH="$LIBS" PYTHONDONTWRITEBYTECODE=1
mkdir -p "$RESULTS"
cd "$ROOT"
# Один тест может упасть, но остальные проверки всё равно нужны, поэтому ошибки не прерывают скрипт
"$SCRIPTS/smoke-test.sh" "$URL" | tee "$RESULTS/smoke-test.txt" || true
BASE_URL="$URL" python3 -m pytest -q -p no:cacheprovider tests/api | tee "$RESULTS/api-tests.txt" || true
python3 tests/load/measure.py "$URL" | tee "$RESULTS/load.txt" || true
python3 tests/ai-eval/run_eval.py "$URL" | tee "$RESULTS/ai-eval.txt" || true
cp tests/results/*.csv tests/results/*.json "$RESULTS/" 2> /dev/null || true
echo
echo "Результаты:"
ls -1 "$RESULTS"
