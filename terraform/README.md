# Инфраструктура EduFix

```
terraform/
├── main.tf          подключает модули
├── variables.tf     входы с проверками
├── outputs.tf       адрес сайта и имена для скриптов
├── providers.tf     версии Terraform и провайдера, общие метки
├── backend.tf       state в Cloud Storage
├── envs/            dev и prod: значения переменных и папка state
├── bootstrap/       один раз на проект: бакет для state и хранилище образов
└── modules/
    ├── network/         VPC, две подсети, правила для входящих и исходящих
    ├── database/        машина с PostgreSQL, диск, снимки, пароль
    ├── api/             Cloud Run с бэкендом, ключ Gemini, права
    ├── frontend/        Cloud Run с nginx: сайт и лимиты частоты
    └── observability/   проверка сайта, алерты, дашборд, бюджет
```

## Команды вручную

Обычно всё делает `src/deployment-scripts/deploy.sh`. По шагам, когда проект и образы уже есть:

```bash
export TF_VAR_project_id=ВАШ_ПРОЕКТ TF_VAR_billing_account=0X0X0X-0X0X0X-0X0X0X
export TF_VAR_alert_email=you@example.com TF_VAR_image_tag=МЕТКА_ОБРАЗА
export GOOGLE_OAUTH_ACCESS_TOKEN=$(gcloud auth print-access-token)
read -rs TF_VAR_gemini_api_key && export TF_VAR_gemini_api_key

terraform init -backend-config=envs/prod.gcs.tfbackend -backend-config="bucket=$TF_VAR_project_id-tfstate"
terraform plan -var-file=envs/prod.tfvars
terraform apply -var-file=envs/prod.tfvars
```

## Окружения

| | dev | prod |
|---|---|---|
| State | папка `dev/` в бакете | папка `prod/` в бакете |
| Копий бэкенда | до 1 | до 3 |
| Запросы к ИИ | 1 в секунду, 100 в день | 2 в секунду, 400 в день |
| Снимки диска с базой | нет | раз в сутки, 7 дней |

Имена ресурсов начинаются с `edufix-dev` или `edufix-prod`, поэтому окружения живут в одном проекте и не мешают друг другу. Бесплатная машина e2-micro одна на аккаунт: dev после проверки удаляют.

## Правила

- Ключ Gemini передаётся через `TF_VAR_gemini_api_key`, пароль базы Terraform придумывает сам. Обе переменные `ephemeral`, а секреты записаны через `secret_data_wo`, поэтому ни в план, ни в state они не попадают.
- `.terraform.lock.hcl` коммитим, `.terraform/` и `*.tfstate` нет.
- Перед коммитом: `terraform fmt -recursive`, `terraform validate`, `checkov -d terraform --config-file .checkov.yaml` из корня.
