# Дешёвое окружение для проверки изменений: без VPC, меньше памяти, короткие логи
environment        = "dev"
enable_vpc         = false
lambda_memory_mb   = 1024
log_retention_days = 3
monthly_budget_usd = 1

ai_daily_limit_per_user = 20
ai_daily_limit_total    = 100

api_throttle = {
  rate     = 5
  burst    = 10
  ai_rate  = 1
  ai_burst = 2
}
