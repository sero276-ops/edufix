output "url" {
  description = "Публичный адрес сайта."
  value       = google_cloud_run_v2_service.web.uri
}

output "service_name" {
  description = "Имя сервиса: по нему ищут логи и метрики."
  value       = google_cloud_run_v2_service.web.name
}
