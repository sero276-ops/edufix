locals {
  name = "edufix-${var.environment}"
}

module "network" {
  source = "./modules/network"
  count  = var.enable_vpc ? 1 : 0

  name       = local.name
  cidr_block = var.vpc_cidr
}

module "database" {
  source = "./modules/database"

  name                = local.name
  deletion_protection = var.deletion_protection
}

module "api" {
  source = "./modules/api"

  name            = local.name
  backend_package = var.backend_package
  memory_mb       = var.lambda_memory_mb

  # Нет VPC: null, и Lambda остаётся в сети AWS
  vpc_config = var.enable_vpc ? {
    subnet_ids         = module.network[0].private_subnet_ids
    security_group_ids = [module.network[0].lambda_security_group_id]
  } : null

  database = {
    endpoint = module.database.endpoint
    arn      = module.database.arn
  }

  gemini_api_key          = var.gemini_api_key
  gemini_key_version      = var.gemini_key_version
  gemini_model            = var.gemini_model
  gemini_fallback_model   = var.gemini_fallback_model
  ai_daily_limit_per_user = var.ai_daily_limit_per_user
  ai_daily_limit_total    = var.ai_daily_limit_total

  throttle           = var.api_throttle
  log_retention_days = var.log_retention_days
}

module "frontend" {
  source = "./modules/frontend"

  name        = local.name
  api_domain  = module.api.api_domain
  price_class = var.cloudfront_price_class
}

module "observability" {
  source = "./modules/observability"

  name                 = local.name
  alert_email          = var.alert_email
  api_id               = module.api.api_id
  function_name        = module.api.function_name
  function_log_group   = module.api.function_log_group
  ai_daily_limit_total = var.ai_daily_limit_total
  monthly_budget_usd   = var.monthly_budget_usd
}
