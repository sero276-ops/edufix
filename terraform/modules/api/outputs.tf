output "api_id" {
  description = "Идентификатор HTTP API: измерение для метрик."
  value       = aws_apigatewayv2_api.this.id
}

output "api_domain" {
  description = "Домен API Gateway без https://, источник для CloudFront."
  value       = replace(aws_apigatewayv2_api.this.api_endpoint, "https://", "")
}

output "function_name" {
  description = "Имя Lambda."
  value       = aws_lambda_function.api.function_name
}

output "function_role_arn" {
  description = "IAM-роль Lambda."
  value       = aws_iam_role.function.arn
}

output "function_log_group" {
  description = "Группа логов Lambda."
  value       = aws_cloudwatch_log_group.function.name
}
