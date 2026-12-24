locals {
  name     = "edufix-${var.environment}"
  registry = "${var.region}-docker.pkg.dev/${var.project_id}/edufix"
  sql      = "${path.root}/../src/application-code/backend/src/main/resources"
  db_tag   = "${local.name}-db" # по этой метке правила сети находят машину с базой
}

module "network" {
  source = "./modules/network"

  name       = local.name
  cidr_block = var.cidr_block
  db_tag     = local.db_tag
}

module "database" {
  source = "./modules/database"

  name             = local.name
  zone             = var.zone
  subnet_id        = module.network.db_subnet_id
  network_tag      = local.db_tag
  schema_file      = "${local.sql}/schema.sql"
  data_file        = "${local.sql}/data.sql"
  password_version = var.db_password_version
  daily_snapshots  = var.daily_snapshots
}

module "api" {
  source = "./modules/api"

  name          = local.name
  region        = var.region
  image         = "${local.registry}/api:${var.image_tag}"
  network_id    = module.network.network_id
  subnet_id     = module.network.run_subnet_id
  max_instances = var.max_instances

  database = {
    address         = module.database.address
    password_secret = module.database.password_secret
  }

  gemini_api_key          = var.gemini_api_key
  gemini_key_version      = var.gemini_key_version
  gemini_model            = var.gemini_model
  gemini_fallback_model   = var.gemini_fallback_model
  ai_daily_limit_per_user = var.ai_daily_limit_per_user
  ai_daily_limit_total    = var.ai_daily_limit_total
}

module "frontend" {
  source = "./modules/frontend"

  name       = local.name
  region     = var.region
  image      = "${local.registry}/web:${var.image_tag}"
  network_id = module.network.network_id
  subnet_id  = module.network.run_subnet_id
  api_url    = module.api.url
  throttle   = var.throttle
}

module "observability" {
  source = "./modules/observability"

  name               = local.name
  project_id         = var.project_id
  billing_account    = var.billing_account
  alert_email        = var.alert_email
  site_url           = module.frontend.url
  web_service        = module.frontend.service_name
  api_service        = module.api.service_name
  db_instance        = module.database.instance_name
  log_uptime_checks  = var.log_uptime_checks
  monthly_budget_usd = var.monthly_budget_usd
}
