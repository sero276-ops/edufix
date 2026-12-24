# Сайт: nginx в Cloud Run. Отдаёт сборку React, ограничивает частоту запросов и передаёт /api/* бэкенду.
# Сайт и API живут на одном адресе, поэтому CORS не нужен. Вторая причина для nginx: балансировщик
# Google с CDN стоил бы около 18 долларов в месяц даже без посетителей.

# Отдельный аккаунт без единой роли: по умолчанию Cloud Run взял бы аккаунт с широкими правами
resource "google_service_account" "web" {
  account_id   = "${var.name}-web"
  display_name = "EduFix website"
}

resource "google_cloud_run_v2_service" "web" {
  name                = "${var.name}-web"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  template {
    service_account                  = google_service_account.web.email
    execution_environment            = "EXECUTION_ENVIRONMENT_GEN1" # быстрее просыпается и работает на 256 МБ
    timeout                          = "40s"
    max_instance_request_concurrency = 80

    # Лимиты частоты nginx считает в каждой копии отдельно, поэтому копия одна
    scaling {
      min_instance_count = 0
      max_instance_count = 1
    }

    # Бэкенд принимает запросы только из сети проекта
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
        limits            = { cpu = "1", memory = "256Mi" }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      dynamic "env" {
        for_each = {
          API_HOST  = trimprefix(var.api_url, "https://")
          API_RATE  = var.throttle.rate
          API_BURST = var.throttle.burst
          AI_RATE   = var.throttle.ai_rate
          AI_BURST  = var.throttle.ai_burst
        }

        content {
          name  = env.key
          value = tostring(env.value)
        }
      }
    }
  }

  # Новая версия сразу получает все запросы. Откат через gcloud действует до следующего apply
  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }
}

# Сайт открыт всем
resource "google_cloud_run_v2_service_iam_member" "public" {
  name     = google_cloud_run_v2_service.web.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
