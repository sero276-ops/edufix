# State лежит в S3, у каждого окружения свой ключ (envs/*.s3.tfbackend).
# Имя бакета содержит номер аккаунта, поэтому передаётся при init:
#   terraform init -backend-config=envs/prod.s3.tfbackend -backend-config="bucket=edufix-tfstate-<ACCOUNT_ID>"
terraform {
  backend "s3" {
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true # блокировка файлом в том же бакете, DynamoDB не нужна
  }
}
