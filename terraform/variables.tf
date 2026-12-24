variable "project_id" {
  description = "ID проекта Google Cloud."
  type        = string
}

variable "billing_account" {
  description = "ID платёжного аккаунта, вида 0X0X0X-0X0X0X-0X0X0X. Нужен для бюджета."
  type        = string
}

variable "environment" {
  description = "Окружение: dev или prod. Входит в имена и метки всех ресурсов."
  type        = string

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment должен быть dev или prod."
  }
}

variable "region" {
  description = "Регион. Бесплатная машина для базы есть только в этих трёх, us-east1 из них ближе всех к Казахстану."
  type        = string
  default     = "us-east1"

  validation {
    condition     = contains(["us-east1", "us-central1", "us-west1"], var.region)
    error_message = "Бесплатная e2-micro есть только в us-east1, us-central1 и us-west1."
  }
}

variable "zone" {
  description = "Зона для машины с базой, внутри региона."
  type        = string
  default     = "us-east1-b"
}

variable "alert_email" {
  description = "Почта для оповещений о сбоях и бюджете."
  type        = string

  validation {
    condition     = can(regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", var.alert_email))
    error_message = "alert_email должен быть адресом почты."
  }
}

variable "image_tag" {
  description = "Метка образов api и web в Artifact Registry. Её задаёт deploy.sh: это номер коммита."
  type        = string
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

# --- Сеть и нагрузка ---

variable "cidr_block" {
  description = "Диапазон IPv4 для подсетей, маска /20."
  type        = string
  default     = "10.20.0.0/20"

  validation {
    condition     = endswith(var.cidr_block, "/20") && can(cidrhost(var.cidr_block, 0))
    error_message = "cidr_block должен быть диапазоном с маской /20."
  }
}

variable "max_instances" {
  description = "Сколько копий бэкенда может работать одновременно. Это и защита от лишних расходов."
  type        = number
  default     = 3

  validation {
    condition     = var.max_instances >= 1 && var.max_instances <= 8
    error_message = "max_instances должен быть от 1 до 8: база принимает 50 подключений, по 5 на копию."
  }
}

variable "throttle" {
  description = "Ограничение в nginx: запросов в секунду и допустимый всплеск. Для адресов ИИ отдельно."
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

variable "db_password_version" {
  description = "Увеличьте на 1, чтобы сменить пароль базы. Машина с базой пересоздастся, данные останутся."
  type        = number
  default     = 1
}

variable "daily_snapshots" {
  description = "Снимок диска с базой раз в сутки, хранится неделю."
  type        = bool
  default     = true
}

variable "log_uptime_checks" {
  description = "Записывать в лог неудачные внешние проверки сайта."
  type        = bool
  default     = true
}

variable "monthly_budget_usd" {
  description = "Месячный бюджет в долларах, при превышении которого приходит письмо."
  type        = number
  default     = 1
}
