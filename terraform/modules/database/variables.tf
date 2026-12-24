variable "name" {
  description = "Префикс имён ресурсов."
  type        = string
}

variable "zone" {
  description = "Зона машины. Бесплатная e2-micro есть только в us-east1, us-central1 и us-west1."
  type        = string
}

variable "subnet_id" {
  description = "Подсеть машины."
  type        = string
}

variable "network_tag" {
  description = "Сетевая метка машины: по ней работают правила сети."
  type        = string
}

variable "postgres_image" {
  description = "Образ PostgreSQL. mirror.gcr.io: копия Docker Hub внутри сети Google, она доступна без интернета."
  type        = string
  default     = "mirror.gcr.io/library/postgres:17"
}

variable "schema_file" {
  description = "SQL с таблицами."
  type        = string
}

variable "data_file" {
  description = "SQL с тестами и вопросами."
  type        = string
}

variable "password_version" {
  description = "Увеличьте на 1, чтобы сменить пароль базы."
  type        = number
}

variable "daily_snapshots" {
  description = "Снимок диска раз в сутки, хранится неделю."
  type        = bool
}
