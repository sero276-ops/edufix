# State лежит в Cloud Storage, у каждого окружения своя папка (envs/*.gcs.tfbackend).
# Имя бакета содержит ID проекта, поэтому передаётся при init:
#   terraform init -backend-config=envs/prod.gcs.tfbackend -backend-config="bucket=<PROJECT_ID>-tfstate"
# Блокировку от одновременных запусков Cloud Storage делает сам.
terraform {
  backend "gcs" {}
}
