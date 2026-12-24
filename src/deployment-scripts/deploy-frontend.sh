#!/usr/bin/env bash
# Собирает сайт и загружает его в S3. Нужны Node.js 20.19+ и AWS CLI.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BUCKET="$(terraform -chdir="$ROOT/terraform" output -raw frontend_bucket)"
DISTRIBUTION="$(terraform -chdir="$ROOT/terraform" output -raw distribution_id)"

cd "$ROOT/src/application-code/frontend"
npm ci --no-audit --no-fund
npm run build

# В именах файлов из assets/ есть хеш, поэтому их можно хранить в кеше год. index.html нельзя.
aws s3 sync dist "s3://$BUCKET" --delete --exclude index.html \
  --cache-control "public,max-age=31536000,immutable" --only-show-errors
aws s3 cp dist/index.html "s3://$BUCKET/index.html" \
  --cache-control "no-cache" --content-type "text/html; charset=utf-8" --only-show-errors
aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/index.html" \
  --query "Invalidation.Status" --output text
