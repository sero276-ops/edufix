output "vpc_id" {
  description = "Идентификатор VPC."
  value       = aws_vpc.this.id
}

output "private_subnet_ids" {
  description = "Приватные подсети для Lambda."
  value       = aws_subnet.private[*].id
}

output "lambda_security_group_id" {
  description = "Группа безопасности Lambda."
  value       = aws_security_group.lambda.id
}
