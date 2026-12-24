#!/usr/bin/env bash
# Расход с начала месяца по данным CloudWatch: src/deployment-scripts/usage.sh prod
# Ничего не меняет. Нужны AWS CLI и terraform init того окружения, которое считаем (его делает deploy.sh).
set -euo pipefail
ENVIRONMENT="${1:-prod}"
NAME="edufix-$ENVIRONMENT"
export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1
TF="$(cd "$(dirname "$0")/../.." && pwd)/terraform"
FROM="$(date -u +%Y-%m-01T00:00:00Z)" TO="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

output() { terraform -chdir="$TF" output -raw "$1"; }
first_label() { sed -E 's#^https://##; s#\..*##' <<<"$1"; }

metric() { # статистика, пространство имён, метрика, измерения Name=..,Value=..
  local stat=$1 namespace=$2 name=$3
  shift 3
  local query='sum(Datapoints[].Sum)'
  [ "$stat" = Sum ] || query='max(Datapoints[].Maximum)'
  aws cloudwatch get-metric-statistics --namespace "$namespace" --metric-name "$name" ${1:+--dimensions "$@"} \
    --start-time "$FROM" --end-time "$TO" --period 86400 --statistics "$stat" --query "$query" --output text | sed 's/^None$/0/'
}
row() { printf '%12s  %s, %s\n' "$(LC_ALL=C awk "BEGIN { printf \"%.${4:-0}f\", $2 }")" "$1" "$3"; }

api="$(first_label "$(output api_url)")" cluster="$(first_label "$(output database_endpoint)")" site="$(output distribution_id)"
memory="$(aws lambda get-function-configuration --function-name "$NAME-api" --query MemorySize --output text)"
cdn=("Name=DistributionId,Value=$site" "Name=Region,Value=Global")

echo "Расход $NAME с $FROM по $TO"
row "Lambda: запросы" "$(metric Sum AWS/Lambda Invocations "Name=FunctionName,Value=$NAME-api")" "из 1 000 000"
row "Lambda: вычисления" "$(metric Sum AWS/Lambda Duration "Name=FunctionName,Value=$NAME-api") / 1000 * $memory / 1024" "ГБ-с из 400 000"
row "API Gateway: запросы" "$(metric Sum AWS/ApiGateway Count "Name=ApiId,Value=$api")" "из 1 000 000"
row "Aurora DSQL: работа" "$(metric Sum AWS/AuroraDSQL TotalDPU "Name=ClusterId,Value=$cluster")" "DPU из 100 000" 1
row "Aurora DSQL: хранение" "$(metric Maximum AWS/AuroraDSQL ClusterStorageSize "Name=ClusterId,Value=$cluster") / 1048576" "МБ из 1024" 2
row "CloudFront: запросы" "$(metric Sum AWS/CloudFront Requests "${cdn[@]}")" "из 10 000 000"
row "CloudFront: трафик" "$(metric Sum AWS/CloudFront BytesDownloaded "${cdn[@]}") / 1048576" "МБ из 1 ТБ" 1
row "CloudWatch: логи" "($(metric Sum AWS/Logs IncomingBytes "Name=LogGroupName,Value=/aws/lambda/$NAME-api") + $(metric Sum AWS/Logs IncomingBytes "Name=LogGroupName,Value=/aws/apigateway/$NAME-api")) / 1048576" "МБ из 5 ГБ" 2
row "Gemini: вызовы" "$(metric Sum "EduFix/$NAME" AiRequests)" "около 500 бесплатно в день"
