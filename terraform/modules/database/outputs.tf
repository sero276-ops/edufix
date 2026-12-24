output "endpoint" {
  description = "Адрес кластера для подключения."
  value       = "${aws_dsql_cluster.this.identifier}.dsql.${data.aws_region.current.region}.on.aws"
}

output "arn" {
  description = "ARN кластера: к нему привязана политика IAM."
  value       = aws_dsql_cluster.this.arn
}
