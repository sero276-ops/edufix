output "site_url" {
  description = "Публичный адрес приложения."
  value       = module.frontend.url
}

output "api_service" {
  description = "Имя сервиса бэкенда: по нему ищут логи."
  value       = module.api.service_name
}

output "db_instance" {
  description = "Имя машины с базой."
  value       = module.database.instance_name
}

output "dashboard_url" {
  description = "Дашборд Cloud Monitoring."
  value       = "https://console.cloud.google.com/monitoring/dashboards/builder/${module.observability.dashboard_id}?project=${var.project_id}"
}
