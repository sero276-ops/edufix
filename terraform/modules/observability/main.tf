# Мониторинг: метрики из логов, 6 алертов, дашборд, два сохранённых запроса и бюджет.
# Всё укладывается в бесплатный лимит CloudWatch: 10 метрик, 10 алертов, 3 дашборда.

data "aws_region" "current" {}

locals {
  namespace = "EduFix/${var.name}"

  # GeminiClient пишет по строке на каждый вызов модели: gemini_call model=... outcome=ok|error
  log_metrics = {
    AiRequests = "gemini_call"
    AiErrors   = "\"outcome=error\""
  }

  alarms = {
    api-5xx = {
      description = "API returns server errors: check Lambda logs"
      namespace   = "AWS/ApiGateway"
      metric      = "5xx"
      dimensions  = { ApiId = var.api_id }
      statistic   = "Sum"
      percentile  = null
      period      = 300
      periods     = 1
      threshold   = 5
    }
    api-latency-p95 = {
      description = "p95 latency above 10 s for 15 minutes: check Gemini latency in Logs Insights"
      namespace   = "AWS/ApiGateway"
      metric      = "Latency"
      dimensions  = { ApiId = var.api_id }
      statistic   = null
      percentile  = "p95"
      period      = 300
      periods     = 3
      threshold   = 10000
    }
    lambda-errors = {
      description = "Lambda crashes or times out"
      namespace   = "AWS/Lambda"
      metric      = "Errors"
      dimensions  = { FunctionName = var.function_name }
      statistic   = "Sum"
      percentile  = null
      period      = 300
      periods     = 1
      threshold   = 3
    }
    lambda-throttles = {
      description = "Not enough Lambda concurrency: users get 503"
      namespace   = "AWS/Lambda"
      metric      = "Throttles"
      dimensions  = { FunctionName = var.function_name }
      statistic   = "Sum"
      percentile  = null
      period      = 300
      periods     = 1
      threshold   = 1
    }
    ai-errors = {
      description = "Gemini fails: check API key and free tier quota in AI Studio"
      namespace   = local.namespace
      metric      = "AiErrors"
      dimensions  = {}
      statistic   = "Sum"
      percentile  = null
      period      = 300
      periods     = 1
      threshold   = 5
    }
    ai-quota-80-percent = {
      description = "80 percent of the daily AI quota is used"
      namespace   = local.namespace
      metric      = "AiRequests"
      dimensions  = {}
      statistic   = "Sum"
      percentile  = null
      period      = 86400
      periods     = 1
      threshold   = floor(var.ai_daily_limit_total * 0.8)
    }
  }
}

resource "aws_sns_topic" "alerts" {
  name = "${var.name}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_log_metric_filter" "this" {
  for_each = local.log_metrics

  name           = each.key
  log_group_name = var.function_log_group
  pattern        = each.value

  metric_transformation {
    name          = each.key
    namespace     = local.namespace
    value         = "1"
    default_value = "0"
  }
}

resource "aws_cloudwatch_metric_alarm" "this" {
  for_each = local.alarms

  alarm_name          = "${var.name}-${each.key}"
  alarm_description   = each.value.description
  namespace           = each.value.namespace
  metric_name         = each.value.metric
  dimensions          = each.value.dimensions
  statistic           = each.value.statistic
  extended_statistic  = each.value.percentile
  period              = each.value.period
  evaluation_periods  = each.value.periods
  threshold           = each.value.threshold
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching" # ночью запросов нет, это не авария
  alarm_actions       = [aws_sns_topic.alerts.arn]
  ok_actions          = [aws_sns_topic.alerts.arn]
}

resource "aws_cloudwatch_dashboard" "this" {
  dashboard_name = var.name

  dashboard_body = jsonencode({
    widgets = [
      {
        type = "metric", x = 0, y = 0, width = 12, height = 6
        properties = {
          title  = "API: requests and errors"
          region = data.aws_region.current.region
          stat   = "Sum"
          period = 300
          metrics = [
            ["AWS/ApiGateway", "Count", "ApiId", var.api_id],
            [".", "4xx", ".", "."],
            [".", "5xx", ".", "."],
          ]
        }
      },
      {
        type = "metric", x = 12, y = 0, width = 12, height = 6
        properties = {
          title  = "API latency, ms"
          region = data.aws_region.current.region
          period = 300
          metrics = [
            ["AWS/ApiGateway", "Latency", "ApiId", var.api_id, { stat = "p50", label = "p50" }],
            ["...", { stat = "p95", label = "p95" }],
          ]
        }
      },
      {
        type = "metric", x = 0, y = 6, width = 12, height = 6
        properties = {
          title  = "Lambda: duration, errors, concurrency"
          region = data.aws_region.current.region
          period = 300
          metrics = [
            ["AWS/Lambda", "Duration", "FunctionName", var.function_name, { stat = "p95", label = "duration p95, ms" }],
            [".", "Errors", ".", ".", { stat = "Sum", yAxis = "right" }],
            [".", "ConcurrentExecutions", ".", ".", { stat = "Maximum", yAxis = "right" }],
          ]
        }
      },
      {
        type = "metric", x = 12, y = 6, width = 12, height = 6
        properties = {
          title  = "AI: Gemini calls and errors"
          region = data.aws_region.current.region
          stat   = "Sum"
          period = 3600
          metrics = [
            [local.namespace, "AiRequests"],
            [local.namespace, "AiErrors"],
          ]
        }
      },
    ]
  })
}

# Готовый запрос для Logs Insights: время ответа модели и доля ошибок
resource "aws_cloudwatch_query_definition" "gemini_latency" {
  name            = "${var.name}/gemini-latency"
  log_group_names = [var.function_log_group]

  query_string = <<-EOT
    filter @message like /gemini_call/
    | parse @message "model=* mode=* prompt=* outcome=* status=* ms=*" as model, mode, prompt, outcome, status, ms
    | stats count(*) as calls, pct(ms, 50) as p50_ms, pct(ms, 95) as p95_ms by model, mode, outcome
  EOT
}

# Холодные старты: сколько раз Lambda поднималась из снимка SnapStart и сколько это заняло
resource "aws_cloudwatch_query_definition" "cold_starts" {
  name            = "${var.name}/cold-starts"
  log_group_names = [var.function_log_group]

  query_string = <<-EOT
    filter @message like /Restore Duration/
    | parse @message "Restore Duration: * ms" as restore_ms
    | stats count(*) as cold_starts, avg(restore_ms) as avg_ms, max(restore_ms) as max_ms
  EOT
}

resource "aws_budgets_budget" "monthly" {
  name         = "${var.name}-monthly"
  budget_type  = "COST"
  time_unit    = "MONTHLY"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"

  # Кредиты не вычитаем: иначе бюджет молчал бы, пока они не закончатся
  cost_types {
    include_credit = false
    include_refund = false
  }

  dynamic "notification" {
    for_each = {
      half     = { threshold = 50, type = "ACTUAL" }
      full     = { threshold = 100, type = "ACTUAL" }
      forecast = { threshold = 100, type = "FORECASTED" }
    }

    content {
      comparison_operator        = "GREATER_THAN"
      threshold                  = notification.value.threshold
      threshold_type             = "PERCENTAGE"
      notification_type          = notification.value.type
      subscriber_email_addresses = [var.alert_email]
    }
  }
}
