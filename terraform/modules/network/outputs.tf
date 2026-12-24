output "network_id" {
  description = "Сеть для Cloud Run."
  value       = google_compute_network.this.id
}

output "run_subnet_id" {
  description = "Подсеть, из которой Cloud Run берёт адреса."
  value       = google_compute_subnetwork.run.id
}

output "db_subnet_id" {
  description = "Подсеть машины с базой."
  value       = google_compute_subnetwork.db.id
}
