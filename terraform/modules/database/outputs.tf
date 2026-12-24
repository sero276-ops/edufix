output "address" {
  description = "Внутренний адрес базы."
  value       = google_compute_address.db.address
}

output "instance_name" {
  description = "Имя машины."
  value       = google_compute_instance.db.name
}

output "password_secret" {
  description = "Секрет с паролем роли edufix_app и его текущая версия."
  value = {
    id      = google_secret_manager_secret.password.secret_id
    version = google_secret_manager_secret_version.password.version
  }
}
