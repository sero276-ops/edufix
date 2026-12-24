output "site_url" {
  description = "Публичный адрес приложения."
  value       = "https://${module.frontend.domain_name}"
}

output "api_url" {
  description = "Прямой адрес API Gateway, нужен для диагностики в обход CloudFront."
  value       = "https://${module.api.api_domain}"
}

output "frontend_bucket" {
  description = "Бакет, куда deploy-frontend.sh загружает сборку сайта."
  value       = module.frontend.bucket_name
}

output "distribution_id" {
  description = "Дистрибутив CloudFront для сброса кеша."
  value       = module.frontend.distribution_id
}

output "database_endpoint" {
  description = "Адрес кластера Aurora DSQL."
  value       = module.database.endpoint
}

output "lambda_role_arn" {
  description = "IAM-роль Lambda. init-db.sh связывает её с ролью edufix_app в базе."
  value       = module.api.function_role_arn
}

output "lambda_function_name" {
  description = "Имя функции: по нему ищут логи и метрики."
  value       = module.api.function_name
}

output "dashboard_url" {
  description = "Дашборд CloudWatch."
  value       = "https://${var.aws_region}.console.aws.amazon.com/cloudwatch/home?region=${var.aws_region}#dashboards:name=${module.observability.dashboard_name}"
}
