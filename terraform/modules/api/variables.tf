variable "name" {
  description = "Префикс имён ресурсов."
  type        = string
}

variable "region" {
  description = "Регион Cloud Run."
  type        = string
}

variable "image" {
  description = "Образ бэкенда в Artifact Registry."
  type        = string
}

variable "network_id" {
  description = "Сеть проекта."
  type        = string
}

variable "subnet_id" {
  description = "Подсеть, из которой сервис берёт адреса."
  type        = string
}

variable "database" {
  description = "Адрес базы и секрет с паролем."
  type = object({
    address = string
    password_secret = object({
      id      = string
      version = string
    })
  })
}

variable "max_instances" {
  description = "Сколько копий сервиса может работать одновременно."
  type        = number
}

variable "gemini_api_key" {
  description = "Ключ Gemini API."
  type        = string
  sensitive   = true
  ephemeral   = true
}

variable "gemini_key_version" {
  description = "Увеличьте на 1, чтобы записать новый ключ."
  type        = number
}

variable "gemini_model" {
  description = "Основная модель."
  type        = string
}

variable "gemini_fallback_model" {
  description = "Запасная модель."
  type        = string
}

variable "ai_daily_limit_per_user" {
  description = "Обращений к ИИ в день на ученика."
  type        = number
}

variable "ai_daily_limit_total" {
  description = "Обращений к ИИ в день на весь сервис."
  type        = number
}
