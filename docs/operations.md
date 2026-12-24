# Эксплуатация

## Где смотреть

| Что | Где в консоли Google Cloud |
|---|---|
| Общая картина | Monitoring → Dashboards → `edufix-prod`: запросы, p50 и p95, вызовы Gemini, копии и процессор базы |
| Работает ли сайт | Monitoring → Uptime checks → `edufix-prod-site` |
| Логи бэкенда | Cloud Run → `edufix-prod-api` → Logs |
| Журнал запросов | Cloud Run → `edufix-prod-web` → Logs: адрес, код, время |
| База | Compute Engine → VM instances → `edufix-prod-db` |
| Расходы | Billing → Budgets & alerts → `edufix-prod-monthly` |

Из терминала:

```bash
# Последние вызовы модели
gcloud logging read 'resource.labels.service_name="edufix-prod-api" AND textPayload:"gemini_call"' --limit=20 --format='value(textPayload)'
# Что происходило при старте базы
gcloud compute instances get-serial-port-output edufix-prod-db --zone=us-east1-b | grep startup-script
```

Каждый вызов модели пишет строку без текста задачи:

```
gemini_call model=gemini-3.5-flash-lite mode=HINT prompt=v2 outcome=ok status=200 ms=1240
```

## Алерты

Письма приходят на адрес, который указали при развёртывании.

| Алерт | Когда срабатывает | Что делать |
|---|---|---|
| `site-down` | Проверка снаружи не получает список тестов хотя бы из двух регионов | Логи `edufix-prod-api`, затем состояние машины с базой |
| `site-5xx` | 5 и больше ошибок сервера за 5 минут | Логи бэкенда за это время |
| `site-latency-p95` | p95 выше 10 секунд 15 минут подряд | Время в строках `gemini_call`: если медленная модель, сменить `gemini_model` |
| `db-cpu` | Процессор базы загружен больше чем на 90% 15 минут | Перенести базу в Cloud SQL или взять машину больше |
| `ai-unavailable` | Обе модели Gemini не ответили | Код в логе: 429 квота, 403 ключ, 5xx сбой Google |
| `ai-quota-80-percent` | За день потрачено 80% квоты ИИ | Дождаться следующего дня или поднять лимит |
| Бюджет | 50% и 100% от 1 доллара, прогноз выше 100% | Billing → Reports: какой сервис растёт |

## Типовые проблемы

| Симптом | Причина | Решение |
|---|---|---|
| Сайт открывается, `/api/tests` отвечает 500, в логах `Connection refused` или `timed out` | Машина с базой ещё запускается или остановлена | Подождать две минуты. Если не помогло: `gcloud compute instances reset edufix-prod-db --zone=us-east1-b` |
| В логах `password authentication failed for user "edufix_app"` | Пароль сменили, а машина или бэкенд работают со старым | Ещё раз `deploy.sh`: он обновит оба |
| Подсказки отвечают 502, в логах `outcome=error status=403` | Неверный или отозванный ключ Gemini | Создать новый ключ и записать его, см. «Смена ключа» |
| Подсказки отвечают 429 «Дневной лимит» | Исчерпана наша квота | `ai_daily_limit_total` в `envs/prod.tfvars`, но не выше лимита в AI Studio |
| Подсказки отвечают 429 «Лимит бесплатных запросов» | Больше 15 запросов в минуту к Gemini | Подождать минуту. На защите не просить всех нажать кнопку сразу |
| Ответ 429 «Слишком много запросов сразу» | Сработал лимит частоты nginx | `throttle` в `envs/prod.tfvars` |
| `/api/*` отвечает 404 страницей Google | Сайт обращается к бэкенду мимо сети проекта, и тот его не пускает | Проверить у `edufix-prod-web` на вкладке Networking: весь трафик через VPC, у подсети включён Private Google Access |
| Первый запрос после паузы идёт несколько секунд | Холодный старт Java | Перед показом один раз открыть сайт и попросить подсказку |
| `deploy.sh`: `Permission denied` или `API has not been used` | Google ещё применяет новые права и API | Скрипт повторяет сам. Если не помогло, запустить его через пять минут |
| `deploy.sh`: `Error acquiring the state lock` | Прошлый запуск прервали, блокировка осталась | Убедиться, что никто не работает, и `terraform -chdir=terraform force-unlock ID` |
| Всё остановилось через 90 дней | Закончился бесплатный период | Перейти на платный тариф: постоянный бесплатный лимит останется |

## Частые операции

**Откат.** Cloud Run хранит прошлые версии, вернуть одну из них можно без сборки:

```bash
gcloud run revisions list --service=edufix-prod-api --region=us-east1
gcloud run services update-traffic edufix-prod-api --region=us-east1 --to-revisions=ИМЯ_ВЕРСИИ=100
```

Следующий `deploy.sh` снова направит запросы на последнюю версию, поэтому ошибку нужно исправить в коде.

**Смена ключа Gemini.** `src/deployment-scripts/deploy.sh prod you@example.com --new-key`. Старый ключ удалите в AI Studio.

**Смена пароля базы.** В `envs/prod.tfvars` добавьте `db_password_version = 2` (потом 3 и так далее) и запустите `deploy.sh`. Машина с базой пересоздастся за пару минут, данные останутся.

**Сменить модель.** `gemini_model` в `envs/prod.tfvars` и `deploy.sh`. После смены повторите оценку ответов: `docs/testing.md`.

**Посмотреть данные в базе:**

```bash
gcloud compute ssh edufix-prod-db --zone=us-east1-b --tunnel-through-iap -- \
  "sudo docker exec postgres psql -U postgres -d edufix -c 'SELECT status, count(*) FROM attempts GROUP BY status'"
```

**Восстановить базу из снимка.** Compute Engine → Snapshots → выбрать снимок → Create disk в зоне `us-east1-b`, затем подключить его к машине вместо `edufix-prod-pgdata` и перезапустить её.
