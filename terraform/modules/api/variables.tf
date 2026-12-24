variable "name" {
  description = "Префикс имён, например edufix-prod."
  type        = string
}

variable "backend_package" {
  description = "Путь к архиву с бэкендом."
  type        = string
}

variable "memory_mb" {
  description = "Память Lambda в МБ."
  type        = number
}

variable "web_adapter_version" {
  description = "Версия слоя Lambda Web Adapter."
  type        = number
  default     = 30
}

variable "vpc_config" {
  description = "Подсети и группы безопасности для Lambda. null: без VPC."
  type = object({
    subnet_ids         = list(string)
    security_group_ids = list(string)
  })
}

variable "database" {
  description = "Адрес и ARN кластера Aurora DSQL."
  type = object({
    endpoint = string
    arn      = string
  })
}

variable "database_user" {
  description = "Роль в базе, под которой работает приложение. Создаёт init-db.sh."
  type        = string
  default     = "edufix_app"
}

variable "gemini_api_key" {
  description = "Ключ Gemini API. Не сохраняется в state."
  type        = string
  sensitive   = true
  ephemeral   = true
}

variable "gemini_key_version" {
  description = "Номер версии ключа: увеличение записывает новый ключ."
  type        = number
}

variable "gemini_model" {
  description = "Основная модель Gemini."
  type        = string
}

variable "gemini_fallback_model" {
  description = "Запасная модель Gemini."
  type        = string
}

variable "ai_daily_limit_per_user" {
  description = "Дневная квота ИИ на ученика."
  type        = number
}

variable "ai_daily_limit_total" {
  description = "Дневная квота ИИ на весь сервис."
  type        = number
}

variable "throttle" {
  description = "Ограничение частоты запросов в API Gateway."
  type = object({
    rate     = number
    burst    = number
    ai_rate  = number
    ai_burst = number
  })
}

variable "log_retention_days" {
  description = "Срок хранения логов в днях."
  type        = number
}
