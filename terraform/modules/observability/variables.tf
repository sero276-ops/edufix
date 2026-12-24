variable "name" {
  description = "Префикс имён ресурсов."
  type        = string
}

variable "project_id" {
  description = "ID проекта Google Cloud."
  type        = string
}

variable "billing_account" {
  description = "Платёжный аккаунт, к которому привязан бюджет."
  type        = string
}

variable "alert_email" {
  description = "Почта для оповещений."
  type        = string
}

variable "site_url" {
  description = "Публичный адрес сайта."
  type        = string
}

variable "web_service" {
  description = "Имя сервиса сайта в Cloud Run."
  type        = string
}

variable "api_service" {
  description = "Имя сервиса бэкенда в Cloud Run."
  type        = string
}

variable "db_instance" {
  description = "Имя машины с базой."
  type        = string
}

variable "log_uptime_checks" {
  description = "Записывать в лог неудачные проверки сайта."
  type        = bool
}

variable "monthly_budget_usd" {
  description = "Месячный бюджет в долларах."
  type        = number
}
