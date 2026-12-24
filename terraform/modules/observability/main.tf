# Мониторинг: внешняя проверка сайта, 6 алертов на почту, дашборд и бюджет.
# Cloud Monitoring и 50 ГБ логов в месяц бесплатны.

locals {
  web_metrics = "resource.type = \"cloud_run_revision\" AND resource.labels.service_name = \"${var.web_service}\""
  api_logs    = "resource.type = \"cloud_run_revision\" AND resource.labels.service_name = \"${var.api_service}\""

  # Условия по готовым метрикам Google
  metric_alerts = {
    site-5xx = {
      text      = "Сайт отвечает ошибками 5xx. Смотрите логи ${var.api_service} за это время."
      filter    = "${local.web_metrics} AND metric.type = \"run.googleapis.com/request_count\" AND metric.labels.response_code_class = \"5xx\""
      aligner   = "ALIGN_DELTA"
      reducer   = "REDUCE_SUM"
      period    = "300s"
      threshold = 4
      duration  = "0s"
    }
    site-latency-p95 = {
      text      = "p95 выше 10 секунд уже 15 минут. Чаще всего медленно отвечает Gemini: время видно в логах gemini_call."
      filter    = "${local.web_metrics} AND metric.type = \"run.googleapis.com/request_latencies\""
      aligner   = "ALIGN_DELTA"
      reducer   = "REDUCE_PERCENTILE_95"
      period    = "300s"
      threshold = 10000
      duration  = "900s"
    }
    site-down = {
      text      = "Проверка извне не получает список тестов: не работает сайт, бэкенд или база."
      filter    = "resource.type = \"uptime_url\" AND metric.type = \"monitoring.googleapis.com/uptime_check/check_passed\" AND metric.labels.check_id = \"${google_monitoring_uptime_check_config.site.uptime_check_id}\""
      aligner   = "ALIGN_NEXT_OLDER"
      reducer   = "REDUCE_COUNT_FALSE"
      period    = "1200s"
      threshold = 1
      duration  = "60s"
    }
    db-cpu = {
      text      = "Процессор машины с базой загружен больше чем на 90% уже 15 минут. Пора переходить на Cloud SQL или машину больше."
      filter    = "resource.type = \"gce_instance\" AND metric.type = \"compute.googleapis.com/instance/cpu/utilization\" AND metric.labels.instance_name = \"${var.db_instance}\""
      aligner   = "ALIGN_MEAN"
      reducer   = "REDUCE_MEAN"
      period    = "300s"
      threshold = 0.9
      duration  = "900s"
    }
  }

  # Условия по строкам в логе бэкенда
  log_alerts = {
    ai-unavailable = {
      text   = "Обе модели Gemini не ответили. Код в логе: 429 квота, 403 ключ, 5xx сбой Google."
      filter = "${local.api_logs} AND textPayload:\"ai_unavailable\""
    }
    ai-quota-80-percent = {
      text   = "Потрачено 80% дневной квоты ИИ. Дождитесь следующего дня или поднимите ai_daily_limit_total."
      filter = "${local.api_logs} AND textPayload:\"ai_quota_80\""
    }
  }
}

resource "google_monitoring_notification_channel" "email" {
  display_name = "${var.name}: почта команды"
  type         = "email"
  labels       = { email_address = var.alert_email }
}

# Раз в 5 минут открывает список тестов из трёх частей света: так проверяются сразу сайт, бэкенд и база.
# Побочная польза: сервисы не успевают остановиться, и ученик не ждёт холодного старта.
resource "google_monitoring_uptime_check_config" "site" {
  display_name       = "${var.name}-site"
  period             = "300s"
  timeout            = "30s"
  selected_regions   = ["EUROPE", "ASIA_PACIFIC", "USA_VIRGINIA"]
  log_check_failures = var.log_uptime_checks

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = trimprefix(var.site_url, "https://")
    }
  }

  http_check {
    path         = "/api/tests"
    port         = 443
    use_ssl      = true
    validate_ssl = true
  }

  content_matchers {
    content = "linear_equations"
  }
}

resource "google_monitoring_alert_policy" "metric" {
  for_each = local.metric_alerts

  display_name          = "${var.name}-${each.key}"
  combiner              = "OR"
  notification_channels = [google_monitoring_notification_channel.email.id]

  documentation {
    content = each.value.text
  }

  conditions {
    display_name = each.key

    condition_threshold {
      filter          = each.value.filter
      comparison      = "COMPARISON_GT"
      threshold_value = each.value.threshold
      duration        = each.value.duration

      aggregations {
        alignment_period     = each.value.period
        per_series_aligner   = each.value.aligner
        cross_series_reducer = each.value.reducer
      }
    }
  }
}

resource "google_monitoring_alert_policy" "log" {
  for_each = local.log_alerts

  display_name          = "${var.name}-${each.key}"
  combiner              = "OR"
  notification_channels = [google_monitoring_notification_channel.email.id]

  documentation {
    content = each.value.text
  }

  conditions {
    display_name = each.key

    condition_matched_log {
      filter = each.value.filter
    }
  }

  # Не больше одного письма в час по одной причине
  alert_strategy {
    auto_close = "3600s"

    notification_rate_limit {
      period = "3600s"
    }
  }
}

# GeminiClient пишет по строке на каждый вызов: gemini_call model=... outcome=ok|error status=... ms=...
resource "google_logging_metric" "ai_calls" {
  name        = "${var.name}-ai-calls"
  description = "Вызовы Gemini по моделям и исходу"
  filter      = "${local.api_logs} AND textPayload:\"gemini_call\""

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"

    labels {
      key        = "outcome"
      value_type = "STRING"
    }

    labels {
      key        = "model"
      value_type = "STRING"
    }
  }

  label_extractors = {
    outcome = "REGEXP_EXTRACT(textPayload, \"outcome=([a-z]+)\")"
    model   = "REGEXP_EXTRACT(textPayload, \"model=([^ ]+)\")"
  }
}

resource "google_monitoring_dashboard" "this" {
  dashboard_json = templatefile("${path.module}/dashboard.json.tftpl", {
    name        = var.name
    web_service = var.web_service
    api_service = var.api_service
    db_instance = var.db_instance
    ai_metric   = google_logging_metric.ai_calls.name
  })
}

# --- Бюджет ---

data "google_project" "this" {}

data "google_billing_account" "this" {
  billing_account = var.billing_account
}

locals {
  # Бюджет задаётся в валюте платёжного аккаунта. Курс здесь примерный, для порога этого хватает
  currency = data.google_billing_account.this.currency_code
  units    = ceil(var.monthly_budget_usd * lookup({ KZT = 500, EUR = 1, RUB = 90 }, local.currency, 1))
}

resource "google_billing_budget" "monthly" {
  billing_account = var.billing_account
  display_name    = "${var.name}-monthly"

  # Кредит бесплатного периода не вычитаем: иначе бюджет молчал бы, пока он не закончится
  budget_filter {
    projects               = ["projects/${data.google_project.this.number}"]
    credit_types_treatment = "INCLUDE_SPECIFIED_CREDITS"
    credit_types           = ["FREE_TIER", "DISCOUNT", "SUSTAINED_USAGE_DISCOUNT"]
  }

  amount {
    specified_amount {
      currency_code = local.currency
      units         = tostring(local.units)
    }
  }

  threshold_rules {
    threshold_percent = 0.5
  }

  threshold_rules {
    threshold_percent = 1.0
  }

  threshold_rules {
    threshold_percent = 1.0
    spend_basis       = "FORECASTED_SPEND"
  }

  all_updates_rule {
    monitoring_notification_channels = [google_monitoring_notification_channel.email.id]
  }
}
