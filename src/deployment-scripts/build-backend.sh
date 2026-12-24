#!/usr/bin/env bash
# Собирает dist/backend.zip для Lambda. Нужны JDK 21 и zip.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/dist/backend"

cd "$ROOT/src/application-code/backend"
./mvnw -B -q -DskipTests package

# Раскладываем jar на app.jar и lib/: так JVM стартует быстрее, чем из вложенных архивов
rm -rf "$OUT" "$ROOT/dist/backend.zip"
java -Djarmode=tools -jar target/prjctEdufix-*.jar extract --destination "$OUT" --application-filename app.jar

cp "$ROOT/src/deployment-scripts/run.sh" "$OUT/run.sh"
chmod +x "$OUT/run.sh"
(cd "$OUT" && zip -qr ../backend.zip .)
echo "Готово: dist/backend.zip, $(du -h "$ROOT/dist/backend.zip" | cut -f1)"
