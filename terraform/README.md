# Инфраструктура EduFix

```
terraform/
├── main.tf          подключает модули
├── variables.tf     входы с проверками
├── outputs.tf       адреса и имена для скриптов
├── providers.tf     версии Terraform и провайдера, общие метки
├── backend.tf       state в S3 с блокировкой
├── envs/            dev и prod: значения переменных и ключ state
├── bootstrap/       один раз на аккаунт: бакет для state
└── modules/
    ├── network/         VPC, приватные подсети, egress-only шлюз, группа безопасности
    ├── database/        кластер Aurora DSQL
    ├── api/             Lambda, API Gateway, IAM-роль, ключ Gemini в SSM
    ├── frontend/        S3, CloudFront, заголовки безопасности
    └── observability/   метрики, алерты, дашборд, бюджет
```

## Команды вручную

Обычно всё делает `src/deployment-scripts/deploy.sh`. По шагам:

```bash
export TF_VAR_alert_email=you@example.com
read -rs TF_VAR_gemini_api_key && export TF_VAR_gemini_api_key
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

terraform init -backend-config=envs/prod.s3.tfbackend -backend-config="bucket=edufix-tfstate-$ACCOUNT"
terraform plan -var-file=envs/prod.tfvars
terraform apply -var-file=envs/prod.tfvars
```

Перед `plan` нужен архив бэкенда: `src/deployment-scripts/build-backend.sh`.

## Окружения

| | dev | prod |
|---|---|---|
| State | `dev/terraform.tfstate` | `prod/terraform.tfstate` |
| Lambda | 1024 МБ, без VPC | 1769 МБ, в приватных подсетях VPC |
| Запросы к ИИ | 1 в секунду, 100 в день | 2 в секунду, 400 в день |
| Логи | 3 дня | 14 дней |

Имена ресурсов начинаются с `edufix-dev` или `edufix-prod`, поэтому оба окружения живут в одном аккаунте и не мешают друг другу.

## Правила

- Ключ Gemini передаётся через `TF_VAR_gemini_api_key`. Переменная объявлена как `ephemeral`, а параметр SSM записан через `value_wo`, поэтому ключ не попадает ни в план, ни в state.
- `.terraform.lock.hcl` коммитим, `.terraform/` и `*.tfstate` нет.
- Перед коммитом: `terraform fmt -recursive`, `terraform validate`, `checkov -d terraform --config-file .checkov.yaml` из корня.
