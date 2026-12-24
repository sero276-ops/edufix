variable "name" {
  description = "Префикс имён, например edufix-prod."
  type        = string
}

variable "cidr_block" {
  description = "Диапазон IPv4 для VPC, маска /16."
  type        = string

  validation {
    condition     = can(cidrhost(var.cidr_block, 0)) && endswith(var.cidr_block, "/16")
    error_message = "cidr_block должен быть диапазоном IPv4 с маской /16."
  }
}

variable "subnet_count" {
  description = "Число приватных подсетей, каждая в своей зоне доступности."
  type        = number
  default     = 2

  validation {
    condition     = var.subnet_count >= 2 && var.subnet_count <= 4
    error_message = "Нужно от 2 до 4 подсетей, чтобы отказ одной зоны не остановил функцию."
  }
}
