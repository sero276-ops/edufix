# Бэкенд: Spring Boot в Lambda за API Gateway.

data "aws_region" "current" {}

data "aws_caller_identity" "current" {}

locals {
  function_name = "${var.name}-api"
  parameter     = "/${replace(var.name, "-", "/")}/gemini-api-key" # /edufix/prod/gemini-api-key
}

# --- Архив с кодом. Через S3, а не напрямую: загрузка с диска в Lambda ограничена 50 МБ ---

resource "aws_s3_bucket" "artifacts" {
  bucket        = "${var.name}-artifacts-${data.aws_caller_identity.current.account_id}"
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "artifacts" {
  bucket = aws_s3_bucket.artifacts.id

  rule {
    id     = "delete-old-builds"
    status = "Enabled"

    filter {}

    expiration {
      days = 30
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 1
    }
  }
}

resource "aws_s3_object" "backend" {
  bucket = aws_s3_bucket.artifacts.id
  key    = "backend-${filemd5(var.backend_package)}.zip"
  source = var.backend_package
}

# --- Ключ Gemini. value_wo не попадает ни в план, ни в state ---

resource "aws_ssm_parameter" "gemini_key" {
  name             = local.parameter
  description      = "Gemini API key for EduFix"
  type             = "SecureString"
  value_wo         = var.gemini_api_key
  value_wo_version = var.gemini_key_version
}

# --- Функция ---

resource "aws_cloudwatch_log_group" "function" {
  name              = "/aws/lambda/${local.function_name}"
  retention_in_days = var.log_retention_days
}

resource "aws_lambda_function" "api" {
  function_name = local.function_name
  description   = "EduFix backend, Spring Boot via Lambda Web Adapter"
  role          = aws_iam_role.function.arn

  s3_bucket = aws_s3_bucket.artifacts.id
  s3_key    = aws_s3_object.backend.key

  runtime       = "java21"
  architectures = ["arm64"]
  handler       = "run.sh"
  layers        = ["arn:aws:lambda:${data.aws_region.current.region}:753240598075:layer:LambdaAdapterLayerArm64:${var.web_adapter_version}"]
  memory_size   = var.memory_mb
  timeout       = 29 # API Gateway ждёт не больше 30 секунд
  publish       = true

  # Снимок прогретой JVM: холодный старт без повторного запуска Spring. Для Java бесплатно
  snap_start {
    apply_on = "PublishedVersions"
  }

  environment {
    variables = {
      AWS_LAMBDA_EXEC_WRAPPER      = "/opt/bootstrap"
      AWS_LWA_PORT                 = "8080"
      AWS_LWA_READINESS_CHECK_PATH = "/api/ping"
      SPRING_PROFILES_ACTIVE       = "aws"
      DSQL_ENDPOINT                = var.database.endpoint
      DB_USER                      = var.database_user
      GEMINI_KEY_PARAMETER         = aws_ssm_parameter.gemini_key.name
      GEMINI_MODEL                 = var.gemini_model
      GEMINI_FALLBACK_MODEL        = var.gemini_fallback_model
      AI_DAILY_LIMIT_PER_USER      = tostring(var.ai_daily_limit_per_user)
      AI_DAILY_LIMIT_TOTAL         = tostring(var.ai_daily_limit_total)
    }
  }

  dynamic "vpc_config" {
    for_each = var.vpc_config == null ? [] : [var.vpc_config]

    content {
      subnet_ids                  = vpc_config.value.subnet_ids
      security_group_ids          = vpc_config.value.security_group_ids
      ipv6_allowed_for_dual_stack = true
    }
  }

  depends_on = [
    aws_cloudwatch_log_group.function,
    aws_iam_role_policy.function,
  ]
}

resource "aws_lambda_alias" "live" {
  name             = "live"
  description      = "Version that serves traffic. Rollback: point the alias to the previous version"
  function_name    = aws_lambda_function.api.function_name
  function_version = aws_lambda_function.api.version
}

# --- API Gateway ---

resource "aws_apigatewayv2_api" "this" {
  name          = local.function_name
  description   = "EduFix HTTP API"
  protocol_type = "HTTP"
}

resource "aws_apigatewayv2_integration" "lambda" {
  api_id                 = aws_apigatewayv2_api.this.id
  integration_type       = "AWS_PROXY"
  integration_method     = "POST"
  integration_uri        = aws_lambda_alias.live.invoke_arn
  payload_format_version = "2.0"
  timeout_milliseconds   = 30000
}

locals {
  ai_routes = [
    "POST /api/problems/recognize",
    "POST /api/problems/{id}/hints",
  ]
  routes = concat(["ANY /api/{proxy+}"], local.ai_routes)
}

resource "aws_apigatewayv2_route" "this" {
  for_each = toset(local.routes)

  api_id    = aws_apigatewayv2_api.this.id
  route_key = each.value
  target    = "integrations/${aws_apigatewayv2_integration.lambda.id}"
}

resource "aws_cloudwatch_log_group" "access" {
  name              = "/aws/apigateway/${local.function_name}"
  retention_in_days = var.log_retention_days
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.this.id
  name        = "$default"
  auto_deploy = true

  default_route_settings {
    throttling_rate_limit  = var.throttle.rate
    throttling_burst_limit = var.throttle.burst
  }

  # Адреса ИИ ограничены строже: каждый вызов тратит бесплатную квоту Gemini
  dynamic "route_settings" {
    for_each = toset(local.ai_routes)

    content {
      route_key              = route_settings.value
      throttling_rate_limit  = var.throttle.ai_rate
      throttling_burst_limit = var.throttle.ai_burst
    }
  }

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.access.arn
    format = jsonencode({
      requestId = "$context.requestId"
      time      = "$context.requestTime"
      route     = "$context.routeKey"
      status    = "$context.status"
      latency   = "$context.responseLatency"
      backend   = "$context.integrationLatency"
    })
  }

  depends_on = [aws_apigatewayv2_route.this]
}

resource "aws_lambda_permission" "api_gateway" {
  statement_id  = "AllowApiGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  qualifier     = aws_lambda_alias.live.name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.this.execution_arn}/*/*"
}
