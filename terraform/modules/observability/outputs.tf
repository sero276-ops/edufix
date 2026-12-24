output "dashboard_name" {
  description = "Имя дашборда CloudWatch."
  value       = aws_cloudwatch_dashboard.this.dashboard_name
}

output "alerts_topic_arn" {
  description = "Тема SNS, куда приходят алерты."
  value       = aws_sns_topic.alerts.arn
}

output "alarm_names" {
  description = "Имена настроенных алертов."
  value       = sort([for a in aws_cloudwatch_metric_alarm.this : a.alarm_name])
}
