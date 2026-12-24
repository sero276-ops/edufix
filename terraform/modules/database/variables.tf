variable "name" {
  description = "Имя кластера в консоли."
  type        = string
}

variable "deletion_protection" {
  description = "Запретить удаление кластера."
  type        = bool
}
