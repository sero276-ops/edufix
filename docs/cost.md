# Cost

Prices and limits were checked on 24 December 2026 for the us-east-1 region.

## Limits, usage and forecast

Assumptions for one student: 12 sessions per month, and in each session 60 API requests, 5 AI requests, 20 website files and 1 MB of traffic. A regular request takes 60 ms of Lambda time, an AI request takes 3 seconds, memory is 1769 MB.

| Service | Free per month | 100 students | 1000 students |
|---|---|---|---|
| Lambda, requests | 1 million | 78 thousand (8%) | 780 thousand (78%) |
| Lambda, compute | 400 thousand GB-s | 39 thousand (10%) | 386 thousand (96%) |
| API Gateway | 1 million, first 12 months | 78 thousand, $0.08 without the benefit | 780 thousand, $0.78 without the benefit |
| Aurora DSQL | 100 thousand DPU and 1 GB | up to 11 thousand DPU (11%) | up to 111 thousand DPU, $0.09 |
| CloudFront | 10 million requests and 1 TB | 102 thousand and 1.2 GB | 1 million and 12 GB |
| CloudWatch | 10 metrics, 10 alarms, 5 GB of logs | 2, 6 and 0.1 GB | 2, 6 and 0.7 GB |
| SSM Parameter Store | standard parameters are free | 1 parameter | 1 parameter |
| VPC, egress-only gateway, IAM, Budgets | free | $0 | $0 |
| Gemini 3.5 Flash-Lite | about 500 requests per day | 200 per day (40%) | 2000 per day: a paid plan is needed, about $116 |
| **Total** | | **less than $1** | **about $117, of which $116 is Gemini** |

The number for DSQL is an upper bound: one API request is counted as a whole TPC-C transaction, which AWS uses to describe the free limit (100 thousand DPU are enough for about 700 thousand transactions). For Gemini: 600 input and 700 output tokens per request, $0.30 and $2.50 per million.

Google shows the free Gemini limit of each project in AI Studio. The number 500 comes from measurements by developers, so compare it with your own project before the launch.

## Actual usage

```bash
src/deployment-scripts/usage.sh prod
```

The script takes the usage of every service since the beginning of the month from CloudWatch and shows the free limit next to it. The amount in dollars is in the console: **Billing and Cost Management → Bills**.

Usage on 24 December 2026, the first day, including tests and the measurement:

| Service | Used | Free per month |
|---|---|---|
| Lambda, requests | 791 | 1 million |
| Lambda, compute | 449 GB-s | 400 thousand GB-s |
| API Gateway | 780 | 1 million |
| Aurora DSQL | 69.1 DPU, 0.21 MB | 100 thousand DPU, 1 GB |
| CloudFront | 1241 requests, 8.9 MB | 10 million requests, 1 TB |
| CloudWatch logs | 0.43 MB | 5 GB |
| Gemini | 131 requests | about 500 per day |

## What keeps the cost low

| Decision | Instead of | Monthly saving |
|---|---|---|
| Egress-only gateway and IPv6 | NAT gateway | the hourly charge for the gateway around the clock |
| Aurora DSQL, paid per request | RDS that runs around the clock | the price of an always-on server |
| SSM Parameter Store | Secrets Manager | the charge for each secret |
| SnapStart | An always-warm Lambda | the price of reserved memory |
| Flash-Lite as the main model | Regular Flash | 25 times more free requests per day |
| Builds in S3 are deleted after 30 days | Keeping all of them | S3 storage |
| Logs for 14 days | No limit | growing log storage |

## Protection from an unexpected bill

1. API Gateway: at most 20 requests per second, at most 2 for AI.
2. Our own daily AI quota: 40 per student, 400 for the whole service.
3. A budget of 1 dollar with emails at 50% and 100% and a forecast.
4. An alert at 80% of the daily AI quota.

With 1000 students and no paid Gemini plan the service will not ruin the team: after 400 requests a day the tutor politely says that the limit is used up, and tests and mistake analysis keep working.

## Price sources

- Lambda: https://aws.amazon.com/lambda/pricing/
- API Gateway: https://aws.amazon.com/api-gateway/pricing/
- Aurora DSQL: https://aws.amazon.com/rds/aurora/dsql/pricing/
- CloudFront: https://aws.amazon.com/cloudfront/pricing/pay-as-you-go/
- CloudWatch: https://aws.amazon.com/cloudwatch/pricing/
- Parameter Store: https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-advanced-parameters.html
- Gemini API: https://aistudio.google.com/docs/pricing
