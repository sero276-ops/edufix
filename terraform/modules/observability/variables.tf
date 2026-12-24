variable "name" {
  description = "Префикс имён, например edufix-prod."
  type        = string
}

variable "alert_email" {
  description = "Куда присылать оповещения."
  type        = string
}

variable "api_id" {
  description = "Идентификатор HTTP API."
  type        = string
}

variable "function_name" {
  description = "Имя Lambda."
  type        = string
}

variable "function_log_group" {
  description = "Группа логов Lambda."
  type        = string
}

variable "ai_daily_limit_total" {
  description = "Дневная квота ИИ: алерт срабатывает на 80 процентах."
  type        = number
}

variable "monthly_budget_usd" {
  description = "Месячный бюджет в долларах."
  type        = number
}
