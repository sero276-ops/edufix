output "url" {
  description = "Адрес сервиса, доступен только из сети проекта."
  value       = google_cloud_run_v2_service.api.uri
}

output "service_name" {
  description = "Имя сервиса: по нему ищут логи и метрики."
  value       = google_cloud_run_v2_service.api.name
}
