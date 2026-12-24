output "domain_name" {
  description = "Домен сайта в CloudFront."
  value       = aws_cloudfront_distribution.this.domain_name
}

output "distribution_id" {
  description = "Идентификатор дистрибутива для сброса кеша."
  value       = aws_cloudfront_distribution.this.id
}

output "bucket_name" {
  description = "Бакет со сборкой сайта."
  value       = aws_s3_bucket.site.id
}
