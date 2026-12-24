# Дешёвое окружение для проверки изменений: одна копия сервиса, без снимков диска.
# Бесплатная машина e2-micro одна на аккаунт, поэтому dev удаляем сразу после проверки.
environment        = "dev"
max_instances      = 1
log_uptime_checks  = false
daily_snapshots    = false
monthly_budget_usd = 1

ai_daily_limit_per_user = 20
ai_daily_limit_total    = 100

throttle = {
  rate     = 5
  burst    = 10
  ai_rate  = 1
  ai_burst = 2
}
