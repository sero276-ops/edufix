# Установка с нуля: от пустого аккаунта AWS до работающего сайта

Есть два пути. Из браузера проще: ничего не нужно ставить. Со своего компьютера удобнее, если вы часто меняете код.

## Из браузера, через AWS CloudShell

CloudShell — терминал внутри консоли AWS. Он уже вошёл в ваш аккаунт, поэтому ключ доступа создавать не нужно.

1. Получите ключ Gemini: шаг 3 ниже.
2. Войдите в консоль AWS, выберите регион **US East (N. Virginia)** и нажмите значок CloudShell `>_`.
3. Разверните проект. Репозиторий должен быть публичным:

   ```bash
   git clone https://github.com/sero276-ops/edufix.git /tmp/edufix && cd /tmp/edufix
   src/deployment-scripts/cloudshell.sh prod you@example.com
   ```

   Скрипт поставит Terraform и запустит `deploy.sh` из шага 4. Он спросит ключ Gemini, покажет план и будет ждать ответа `yes`.
4. Подтвердите оповещения: шаг 5 ниже.
5. Проверьте сайт и снимите замеры. Это занимает около 10 минут:

   ```bash
   src/deployment-scripts/cloudshell.sh check
   ```

План, замеры и ответы ИИ лежат в `~/edufix-results`, скачать их можно через **Actions → Download file**.

CloudShell закрывает сеанс, если 20 минут не трогать клавиатуру и мышь, даже когда команда ещё работает. Пока идёт развёртывание, иногда щёлкайте в окне терминала. Если сеанс всё же закрылся, повторите шаг 3: state хранится в S3, поэтому созданное не потеряется. При ошибке `Error acquiring the state lock` помогут [типовые проблемы](operations.md#типовые-проблемы).

## Со своего компьютера

### 1. Поставьте инструменты

macOS:

```bash
brew tap hashicorp/tap
brew install awscli hashicorp/tap/terraform openjdk@21 node libpq
brew link --force libpq
export PATH="$(brew --prefix openjdk@21)/bin:$PATH"
```

Windows: установите WSL (`wsl --install`) и работайте в Ubuntu.

Проверьте версии:

| Команда | Нужно |
|---|---|
| `aws --version` | 2.x |
| `terraform version` | 1.16 и новее |
| `java -version` | 21 |
| `node -v` | 20.19 и новее |
| `psql --version` | 14 и новее |

### 2. Дайте терминалу доступ к AWS

1. В консоли AWS откройте **IAM → Users → Create user**, имя `edufix-deployer`, политика `AdministratorAccess`.
2. На странице пользователя: **Security credentials → Create access key → Command Line Interface**.
3. В терминале:

```bash
aws configure                  # ключ, секрет, регион us-east-1, формат json
aws sts get-caller-identity    # должен показать номер вашего аккаунта
```

После защиты удалите этот ключ: он даёт полный доступ к аккаунту.

### 3. Получите ключ Gemini

1. Откройте https://aistudio.google.com/apikey и нажмите **Create API key**.
2. Там же, в разделе **Rate limits**, посмотрите дневной лимит `gemini-3.5-flash-lite` для своего проекта. Если он меньше 500, уменьшите `ai_daily_limit_total` в `terraform/envs/prod.tfvars`: наш лимит должен быть ниже.

Ключ никуда не записывайте: скрипт спросит его сам.

### 4. Скачайте код и разверните

```bash
git clone https://github.com/sero276-ops/edufix.git
cd edufix
src/deployment-scripts/deploy.sh prod you@example.com
```

Что делает скрипт:

1. Создаёт бакет для state, если его ещё нет.
2. Собирает бэкенд в `dist/backend.zip`.
3. Показывает план и ждёт ответа `yes`, потом создаёт ресурсы. План первого запуска сохраняется в `dist/terraform-plan-prod.txt`: он нужен для приложения к отчёту, следующие запуски его не перезаписывают.
4. Создаёт таблицы, тесты и роль приложения в базе.
5. Собирает сайт, загружает в S3 и сбрасывает кеш.
6. Проверяет пять адресов и печатает публичный URL.

Дольше всего ждать CloudFront и снимок Lambda. Если скрипт прервался, запустите его снова: он продолжит с того же места.

### 5. Подтвердите оповещения

На почту придёт письмо «AWS Notification - Subscription Confirmation». Нажмите **Confirm subscription**, иначе алерты не дойдут.

### 6. Проверьте

```bash
src/deployment-scripts/smoke-test.sh https://dxxxx.cloudfront.net
pip install -r tests/requirements.txt
BASE_URL=https://dxxxx.cloudfront.net pytest tests/api
```

Откройте сайт в окне инкогнито и с телефона.

## Обновить

Изменили код или настройки: снова запустите `deploy.sh prod you@example.com`. Только сайт: `deploy-frontend.sh`.

## Удалить

```bash
src/deployment-scripts/destroy.sh prod you@example.com
```

Удаление сетевых интерфейсов Lambda может занять больше получаса, это нормально. Бакет со state остаётся, его при желании удаляют вручную.
