# Эксплуатация

## Где смотреть

| Что | Где |
|---|---|
| Общая картина | CloudWatch → Dashboards → `edufix-prod`: запросы, ошибки, p50 и p95, Lambda, вызовы Gemini |
| Логи бэкенда | CloudWatch → Log groups → `/aws/lambda/edufix-prod-api` |
| Журнал запросов | `/aws/apigateway/edufix-prod-api`: адрес, код, время |
| Скорость Gemini | CloudWatch → Logs Insights → Saved queries → `edufix-prod/gemini-latency` |
| Холодные старты | Там же, `edufix-prod/cold-starts` |
| База | Aurora DSQL → Clusters → `edufix-prod`, вкладка Monitoring |
| Расходы | Billing → Budgets → `edufix-prod-monthly` |

Из терминала: `aws logs tail /aws/lambda/edufix-prod-api --follow`.

Каждый вызов модели пишет строку без текста задачи:

```
gemini_call model=gemini-3.5-flash-lite mode=HINT prompt=v2 outcome=ok status=200 ms=1240
```

## Алерты

Письма приходят на адрес, который указали при развёртывании.

| Алерт | Когда срабатывает | Что делать |
|---|---|---|
| `api-5xx` | 5 и больше ошибок сервера за 5 минут | Логи Lambda за это время |
| `api-latency-p95` | p95 выше 10 секунд 15 минут подряд | Запрос `gemini-latency`: если медленная модель, сменить `gemini_model` |
| `lambda-errors` | 3 и больше падений за 5 минут | Логи Lambda: нехватка памяти или таймаут |
| `lambda-throttles` | Хотя бы один отказ из-за нехватки параллельности | Service Quotas → Lambda → Concurrent executions |
| `ai-errors` | 5 и больше ошибок Gemini за 5 минут | Код в логе: 429 квота, 403 ключ, 5xx сбой Google |
| `ai-quota-80-percent` | За день потрачено 80% квоты ИИ | Дождаться следующего дня или поднять лимит |
| Бюджет | 50% и 100% от 1 доллара, прогноз выше 100% | Billing → Bills: какой сервис растёт |

## Типовые проблемы

| Симптом | Причина | Решение |
|---|---|---|
| Сайт открывается, API отвечает 500, в логах `permission denied` или `role "edufix_app" does not exist` | Не создана роль в базе | `src/deployment-scripts/init-db.sh` |
| API отвечает 500 после пересоздания Lambda, в логах `access denied` от DSQL | У новой IAM-роли другой ARN | Снова `init-db.sh`: он свяжет роль с базой |
| Подсказки отвечают 502, в логах `outcome=error status=400` или `403` | Неверный или отозванный ключ Gemini | Записать ключ заново: `src/deployment-scripts/gemini-key.sh prod` |
| Подсказки отвечают 429 «Дневной лимит» | Исчерпана наша квота | `ai_daily_limit_total` в `envs/prod.tfvars`, но не выше лимита в AI Studio |
| Подсказки отвечают 429 «Лимит бесплатных запросов» | Больше 15 запросов в минуту к Gemini | Подождать минуту. На защите не просить всех нажать кнопку сразу |
| В логах `Connection timed out` при обращении к Gemini, SSM или базе | Нет выхода по IPv6: сеть или регион его не поддерживают | В `envs/prod.tfvars` поставить `enable_vpc = false` и применить. Lambda выйдет через сеть AWS |
| Первый запрос после паузы идёт несколько секунд | Холодный старт: Lambda поднимается из снимка | Перед показом один раз открыть сайт и попросить подсказку |
| После обновления видна старая версия сайта | Браузер держит старый `index.html` | Обновить с Ctrl+F5, проверить, что `deploy-frontend.sh` дошёл до сброса кеша |
| `terraform apply`: `Error acquiring the state lock` | Прошлый запуск прервали, блокировка осталась | Убедиться, что никто не работает, и `terraform -chdir=terraform force-unlock ID` |
| `terraform destroy` долго удаляет группу безопасности | AWS освобождает сетевые интерфейсы Lambda | Подождать, при ошибке запустить ещё раз |
| Письма об алертах не приходят | Не подтверждена подписка SNS | Найти письмо от AWS и нажать Confirm subscription |

## Частые операции

**Откат бэкенда.** Псевдоним `live` можно вернуть на прошлую версию без сборки:

```bash
aws lambda list-versions-by-function --function-name edufix-prod-api --query "Versions[].Version"
aws lambda update-alias --function-name edufix-prod-api --name live --function-version НОМЕР
```

Следующий `terraform apply` снова укажет на последнюю версию, поэтому ошибку нужно исправить в коде.

**Смена ключа Gemini.** Запустите `src/deployment-scripts/gemini-key.sh prod`: он спросит ключ, проверит его у Google и запишет в Parameter Store. Lambda прочитает его в течение 10 минут. Старый ключ удалите в AI Studio.

**Сменить модель.** `gemini_model` в `envs/prod.tfvars` и `deploy.sh`. После смены повторите оценку ответов: `docs/testing.md`.

**Посмотреть данные в базе:**

```bash
HOST=$(terraform -chdir=terraform output -raw database_endpoint)
export PGSSLMODE=require PGPASSWORD=$(aws dsql generate-db-connect-admin-auth-token --hostname "$HOST" --region us-east-1)
psql -h "$HOST" -U admin -d postgres -c "SELECT status, count(*) FROM attempts GROUP BY status"
```
