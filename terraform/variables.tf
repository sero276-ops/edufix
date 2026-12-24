variable "environment" {
  description = "Окружение: dev или prod. Входит в имена и метки всех ресурсов."
  type        = string

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment должен быть dev или prod."
  }
}

variable "aws_region" {
  description = "Регион AWS."
  type        = string
  default     = "us-east-1"
}

variable "alert_email" {
  description = "Почта для оповещений CloudWatch и AWS Budgets. После apply нужно подтвердить подписку по ссылке из письма."
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.alert_email))
    error_message = "alert_email должен быть адресом почты."
  }
}

# --- ИИ ---

variable "gemini_api_key" {
  description = "Ключ Gemini API. Передаётся через TF_VAR_gemini_api_key и не сохраняется в state."
  type        = string
  sensitive   = true
  ephemeral   = true
}

variable "gemini_key_version" {
  description = "Увеличьте на 1, чтобы Terraform записал новый ключ Gemini."
  type        = number
  default     = 1
}

variable "gemini_model" {
  description = "Основная модель."
  type        = string
  default     = "gemini-3.5-flash-lite"
}

variable "gemini_fallback_model" {
  description = "Запасная модель: на неё бэкенд переходит при 429, 5xx и таймауте."
  type        = string
  default     = "gemini-3.8-flash"
}

variable "ai_daily_limit_per_user" {
  description = "Сколько обращений к ИИ в день доступно одному ученику."
  type        = number
  default     = 40
}

variable "ai_daily_limit_total" {
  description = "Сколько обращений к ИИ в день доступно всему сервису. Держим ниже бесплатного лимита Gemini."
  type        = number
  default     = 400
}

# --- Бэкенд ---

variable "backend_package" {
  description = "Путь к архиву бэкенда, который собирает src/deployment-scripts/build-backend.sh."
  type        = string
  default     = "../dist/backend.zip"
}

variable "lambda_memory_mb" {
  description = "Память Lambda. Вместе с памятью растёт доля процессора: от 1769 МБ это целое ядро."
  type        = number
  default     = 1769

  validation {
    condition     = var.lambda_memory_mb >= 512 && var.lambda_memory_mb <= 3008
    error_message = "lambda_memory_mb должен быть от 512 до 3008."
  }
}

variable "enable_vpc" {
  description = "Подключить Lambda к приватным подсетям своей VPC. false: Lambda работает в сети AWS без VPC."
  type        = bool
  default     = true
}

variable "vpc_cidr" {
  description = "Диапазон IPv4 для VPC."
  type        = string
  default     = "10.20.0.0/16"
}

variable "api_throttle" {
  description = "Ограничение API Gateway: запросов в секунду и допустимый всплеск. Для адресов ИИ отдельно."
  type = object({
    rate     = number
    burst    = number
    ai_rate  = number
    ai_burst = number
  })
  default = {
    rate     = 20
    burst    = 40
    ai_rate  = 2
    ai_burst = 5
  }
}

# --- Данные и эксплуатация ---

variable "deletion_protection" {
  description = "Запретить удаление базы. Перед terraform destroy нужно выключить."
  type        = bool
  default     = false
}

variable "log_retention_days" {
  description = "Сколько дней хранить логи CloudWatch."
  type        = number
  default     = 14
}

variable "monthly_budget_usd" {
  description = "Месячный бюджет, при превышении которого приходит письмо."
  type        = number
  default     = 1
}

variable "cloudfront_price_class" {
  description = "Набор точек CloudFront. PriceClass_200 включает Ближний Восток и Азию, они ближе к Казахстану."
  type        = string
  default     = "PriceClass_200"
}
