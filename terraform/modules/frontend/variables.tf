variable "name" {
  description = "Префикс имён ресурсов."
  type        = string
}

variable "region" {
  description = "Регион Cloud Run."
  type        = string
}

variable "image" {
  description = "Образ сайта в Artifact Registry."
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

variable "api_url" {
  description = "Адрес бэкенда."
  type        = string
}

variable "throttle" {
  description = "Запросов в секунду и допустимый всплеск, отдельно для адресов ИИ."
  type = object({
    rate     = number
    burst    = number
    ai_rate  = number
    ai_burst = number
  })
}
