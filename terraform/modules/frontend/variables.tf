variable "name" {
  description = "Префикс имён, например edufix-prod."
  type        = string
}

variable "api_domain" {
  description = "Домен API Gateway без https://."
  type        = string
}

variable "price_class" {
  description = "Набор точек присутствия CloudFront."
  type        = string

  validation {
    condition     = contains(["PriceClass_100", "PriceClass_200", "PriceClass_All"], var.price_class)
    error_message = "price_class должен быть PriceClass_100, PriceClass_200 или PriceClass_All."
  }
}

variable "content_security_policy" {
  description = "Откуда страница может загружать код, стили и данные. unsafe-inline в стилях нужен формулам KaTeX."
  type        = string
  default     = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
}
