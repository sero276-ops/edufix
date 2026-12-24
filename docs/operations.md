# Operations

## Where to look

| What | Where |
|---|---|
| Overview | CloudWatch → Dashboards → `edufix-prod`: requests, errors, p50 and p95, Lambda, Gemini calls |
| Backend logs | CloudWatch → Log groups → `/aws/lambda/edufix-prod-api` |
| Access log | `/aws/apigateway/edufix-prod-api`: address, code, time |
| Gemini speed | CloudWatch → Logs Insights → Saved queries → `edufix-prod/gemini-latency` |
| Cold starts | The same place, `edufix-prod/cold-starts` |
| Database | Aurora DSQL → Clusters → `edufix-prod`, Monitoring tab |
| Spending | Billing → Budgets → `edufix-prod-monthly` |

From a terminal: `aws logs tail /aws/lambda/edufix-prod-api --follow`.

Every model call writes one line without the text of the problem:

```
gemini_call model=gemini-3.5-flash-lite mode=HINT prompt=v2 outcome=ok status=200 ms=1240
```

## Alerts

Emails go to the address given during deployment.

| Alert | When it fires | What to do |
|---|---|---|
| `api-5xx` | 5 or more server errors in 5 minutes | Lambda logs for that time |
| `api-latency-p95` | p95 above 10 seconds for 15 minutes in a row | Run the `gemini-latency` query; if the model is slow, change `gemini_model` |
| `lambda-errors` | 3 or more failures in 5 minutes | Lambda logs: not enough memory or a timeout |
| `lambda-throttles` | At least one call rejected because of the concurrency limit | Service Quotas → Lambda → Concurrent executions |
| `ai-errors` | 5 or more Gemini errors in 5 minutes | The code in the log: 429 quota, 403 key, 5xx a failure at Google |
| `ai-quota-80-percent` | 80% of the daily AI quota is used | Wait until the next day or raise the limit |
| Budget | 50% and 100% of 1 dollar, forecast above 100% | Billing → Bills: find the growing service |

## Common problems

| Symptom | Cause | Solution |
|---|---|---|
| The website opens, the API returns 500, the logs say `permission denied` or `role "edufix_app" does not exist` | The database role was not created | `src/deployment-scripts/init-db.sh` |
| The API returns 500 after Lambda was recreated, the logs say `access denied` from DSQL | The new IAM role has a different ARN | Run `init-db.sh` again: it links the role to the database |
| Hints return 502, the logs say `outcome=error status=400` or `403` | The Gemini key is wrong or revoked | Save the key again: `src/deployment-scripts/gemini-key.sh prod` |
| Hints return 429 with the daily limit message | Our own quota is used up | `ai_daily_limit_total` in `envs/prod.tfvars`, but not above the limit in AI Studio |
| Hints return 429 with the free requests message | More than 15 requests to Gemini per minute | Wait a minute. At the defence, do not ask everyone to press the button at once |
| The logs say `Connection timed out` when calling Gemini, SSM or the database | No outbound IPv6: the network or the region does not support it | Set `enable_vpc = false` in `envs/prod.tfvars` and apply. Lambda will go out through the AWS network |
| The first request after a pause takes several seconds | Cold start: Lambda is restored from a snapshot | Open the website and ask for one hint before a demonstration |
| The old version of the website is shown after an update | The browser keeps the old `index.html` | Reload with Ctrl+F5 and check that `deploy-frontend.sh` reached the cache reset |
| `terraform apply`: `Error acquiring the state lock` | The previous run was interrupted and the lock remained | Make sure nobody is working, then `terraform -chdir=terraform force-unlock ID` |
| `terraform destroy` removes the security group for a long time | AWS is releasing the Lambda network interfaces | Wait; if it fails, run it again |
| Alert emails do not arrive | The SNS subscription is not confirmed | Find the email from AWS and click Confirm subscription |

## Frequent operations

**Roll back the backend.** The `live` alias can point to the previous version again, no build is needed:

```bash
aws lambda list-versions-by-function --function-name edufix-prod-api --query "Versions[].Version"
aws lambda update-alias --function-name edufix-prod-api --name live --function-version NUMBER
```

The next `terraform apply` will point it to the latest version again, so the mistake has to be fixed in the code.

**Change the Gemini key.** Run `src/deployment-scripts/gemini-key.sh prod`: it asks for the key, checks it at Google and saves it to Parameter Store. Lambda reads it within 10 minutes. Delete the old key in AI Studio.

**Change the model.** `gemini_model` in `envs/prod.tfvars`, then `deploy.sh`. After the change repeat the answer evaluation: [testing.md](testing.md).

**Look at the data in the database:**

```bash
HOST=$(terraform -chdir=terraform output -raw database_endpoint)
export PGSSLMODE=require PGPASSWORD=$(aws dsql generate-db-connect-admin-auth-token --hostname "$HOST" --region us-east-1)
psql -h "$HOST" -U admin -d postgres -c "SELECT status, count(*) FROM attempts GROUP BY status"
```
