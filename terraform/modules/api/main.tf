# Бэкенд: Spring Boot в Cloud Run. Копии появляются под нагрузку и исчезают, когда запросов нет.
# Из интернета сервис недоступен (INTERNAL_ONLY): к нему обращается только сайт, через сеть проекта.

resource "google_service_account" "api" {
  account_id   = "${var.name}-api"
  display_name = "EduFix API"
}

# --- Ключ Gemini: лежит в Secret Manager, в state и в план не попадает ---

resource "google_secret_manager_secret" "gemini" {
  secret_id           = "${var.name}-gemini-key"
  deletion_protection = false

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "gemini" {
  secret                 = google_secret_manager_secret.gemini.id
  secret_data_wo         = var.gemini_api_key
  secret_data_wo_version = var.gemini_key_version
}

locals {
  # Переменная контейнера => секрет, из которого она берётся
  secrets = {
    GEMINI_API_KEY = {
      id      = google_secret_manager_secret.gemini.secret_id
      version = google_secret_manager_secret_version.gemini.version
    }
    DB_PASSWORD = var.database.password_secret
  }

  settings = {
    SPRING_PROFILES_ACTIVE  = "cloud"
    DB_URL                  = "jdbc:postgresql://${var.database.address}:5432/edufix"
    DB_USER                 = "edufix_app"
    GEMINI_MODEL            = var.gemini_model
    GEMINI_FALLBACK_MODEL   = var.gemini_fallback_model
    AI_DAILY_LIMIT_PER_USER = tostring(var.ai_daily_limit_per_user)
    AI_DAILY_LIMIT_TOTAL    = tostring(var.ai_daily_limit_total)
  }
}

# Сервис читает ровно два секрета, других прав в проекте у него нет
resource "google_secret_manager_secret_iam_member" "api" {
  for_each = local.secrets

  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.api.member
}

# --- Сервис ---

resource "google_cloud_run_v2_service" "api" {
  name                = "${var.name}-api"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_INTERNAL_ONLY"
  deletion_protection = false

  template {
    service_account                  = google_service_account.api.email
    timeout                          = "35s" # две попытки к Gemini по 12 секунд и запас
    max_instance_request_concurrency = 20

    scaling {
      min_instance_count = 0
      max_instance_count = var.max_instances
    }

    # Весь трафик идёт через свою сеть: к базе по внутреннему адресу, к Gemini внутри сети Google
    vpc_access {
      egress = "ALL_TRAFFIC"

      network_interfaces {
        network    = var.network_id
        subnetwork = var.subnet_id
      }
    }

    containers {
      image = var.image

      ports {
        container_port = 8080
      }

      resources {
        limits            = { cpu = "1", memory = "1Gi" }
        cpu_idle          = true # платим только за время ответа на запросы
        startup_cpu_boost = true
      }

      startup_probe {
        period_seconds    = 2
        timeout_seconds   = 2
        failure_threshold = 60

        http_get {
          path = "/api/ping"
        }
      }

      dynamic "env" {
        for_each = local.settings

        content {
          name  = env.key
          value = env.value
        }
      }

      dynamic "env" {
        for_each = local.secrets

        content {
          name = env.key

          value_source {
            secret_key_ref {
              secret  = env.value.id
              version = env.value.version
            }
          }
        }
      }
    }
  }

  # Новая версия сразу получает все запросы. Откат через gcloud действует до следующего apply
  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [google_secret_manager_secret_iam_member.api]
}

# Проверку Google-аккаунта отключаем: nginx её не проходит. Чужих запросов нет, их не пускает ingress
resource "google_cloud_run_v2_service_iam_member" "invoker" {
  name     = google_cloud_run_v2_service.api.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
