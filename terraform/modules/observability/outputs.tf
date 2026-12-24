output "dashboard_id" {
  description = "ID дашборда Cloud Monitoring."
  value       = element(split("/", google_monitoring_dashboard.this.id), -1)
}
