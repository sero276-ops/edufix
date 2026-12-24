# Окружение, которое показываем на защите
environment        = "prod"
max_instances      = 3
log_uptime_checks  = true
daily_snapshots    = true
monthly_budget_usd = 1

ai_daily_limit_per_user = 40
ai_daily_limit_total    = 400

throttle = {
  rate     = 20
  burst    = 40
  ai_rate  = 2
  ai_burst = 5
}
