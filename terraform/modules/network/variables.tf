variable "name" {
  description = "Префикс имён ресурсов."
  type        = string
}

variable "cidr_block" {
  description = "Диапазон IPv4 для подсетей, маска /20."
  type        = string
}

variable "db_tag" {
  description = "Сетевая метка машины с базой: по ней работают правила для входящих."
  type        = string
}
