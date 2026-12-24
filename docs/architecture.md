# Architecture

EduFix has no always-on servers: while nobody is studying, nothing runs and there is nothing to pay for. Everything in the diagrams is described in `terraform/`.

## Diagram

![EduFix architecture on AWS](diagrams/architecture.png)

1. The student opens the CloudFront address and needs no other address.
2. Pages come from a private S3 bucket that only this distribution can read.
3. CloudFront passes `/api/*` requests to API Gateway without caching. The website and the API share one address, so CORS is not needed.
4. API Gateway limits the request rate and invokes Lambda with the Spring Boot backend.
5. Lambda reads and writes Aurora DSQL. There is no password: access uses a temporary IAM token.
6. Lambda calls Gemini over IPv6 through an egress-only gateway. It takes the key from Parameter Store.

CloudWatch collects logs and metrics, SNS sends incident emails, and AWS Budgets sends emails about spending.

## Services

| Service | Purpose | Main settings | Module |
|---|---|---|---|
| CloudFront | Single address, HTTPS, cache | HTTP/3, CSP and HSTS, a function for direct links | `frontend` |
| S3 | Website build, backend archives, state | Public access blocked, OAC | `frontend`, `api`, `bootstrap` |
| API Gateway (HTTP API) | Entry point for the API | 20 requests per second, 2 for AI | `api` |
| Lambda | Backend | Java 21, arm64, 1769 MB, 29 s, SnapStart, `live` alias | `api` |
| Aurora DSQL | Attempts, answers, problems, hints | PostgreSQL-compatible, IAM access | `database` |
| SSM Parameter Store | Gemini key | SecureString | `api` |
| VPC | Lambda network | 2 private subnets, egress-only gateway, security group | `network` |
| IAM | Lambda permissions | 1 role, 4 permissions | `api` |
| CloudWatch | Logs, metrics, alarms, dashboard | 6 alarms, logs kept for 14 days | `observability` |
| SNS | Incident emails | 1 topic | `observability` |
| AWS Budgets | Cost control | 1 dollar per month | `observability` |
| Gemini API (Google) | Recognition and explanations | `gemini-3.5-flash-lite`, fallback `gemini-3.8-flash` | external |

## Data flows

![Data flows](diagrams/data-flow.png)

The backend does not save the picture: only the formula remains after recognition. Correct answers to the tests are stored in the database and are not sent to the browser.

## The main request step by step

![Sequence of a hint request](diagrams/sequence.png)

API Gateway waits for a response for 30 seconds. This is why each model gets 12 seconds and the Lambda limit is 29.

## Decisions

| Decision | Alternatives | Reason |
|---|---|---|
| Lambda | EC2, ECS Fargate | The load is uneven: high before school tests, zero at night. We pay only for calls |
| Spring Boot in Lambda through Web Adapter | Rewrite in Python | The backend remains an ordinary web application that runs both locally and in Lambda |
| SnapStart | An always-warm Lambda | Spring starts slowly. A snapshot removes this start and is free for Java |
| Aurora DSQL | DynamoDB, RDS | Mistake analysis needs JOIN and GROUP BY over three tables, which DynamoDB does not have. RDS runs and costs money around the clock |
| Own VPC and an egress-only gateway | Lambda without a VPC, a NAT gateway | The security group limits outbound ports. The gateway is free, NAT is charged for every hour |
| Parameter Store | Secrets Manager, Lambda variables | Free, encrypted with KMS. In Lambda variables the key would be visible to everyone with console access |
| CloudFront in front of the API | A separate API address | One domain: no CORS, security headers in one place |
| Flash-Lite as the main model | Flash | About 500 free requests per day against 20 |

## What changed from the first plan

The team drew the first diagram before the code was written. The backend required changes:

| In the plan | Now | Reason |
|---|---|---|
| Next.js | React and Vite | Only static files are needed, server rendering is not used |
| Python in Lambda, five functions | Java 21, one function | The backend is written in Spring Boot. The five functions became controllers of one application |
| DynamoDB | Aurora DSQL | Mistake analysis needs SQL |
| Pictures uploaded to S3 through a temporary link | A picture of up to 1 MB in the request | Pictures do not have to be stored: less data and fewer steps |
| Secrets Manager | Parameter Store | The same encryption for free |
| A VPC for the future, not used | Lambda runs in it | The network now has a purpose: inbound traffic is closed, outbound traffic is limited |

## Security

**Lambda permissions.** One role, four permissions:

| Permission | Resource | Purpose |
|---|---|---|
| `logs:CreateLogStream`, `logs:PutLogEvents` | Its own log group | Write logs |
| `dsql:DbConnect` | Its own cluster | Connect to the database as `edufix_app` |
| `ssm:GetParameter` | One parameter | Read the Gemini key |
| `ec2:*NetworkInterface*` and three more | All interfaces: AWS does not allow narrowing | Connect to the VPC |

**Database role.** `edufix_app` reads, adds and changes rows. It cannot create or drop tables.

**Network.** There are no inbound rules. Outbound: only TCP 443 (Gemini, SSM) and 5432 (database) over IPv6. The default security group is fully closed.

**Secrets.** The Gemini key is in Parameter Store. It is not in the repository, the Lambda variables, the plan or the state: the parameter is written through `value_wo`. There are no database passwords.

**Student data.** A random UUID from the browser is used instead of a name and an email. Other people's problems and attempts return 404.

**AI.** Protection from prompt injection: [ai-prompts.md](ai-prompts.md). Protection from quota exhaustion: the API Gateway limit, a daily quota per student and for the whole service, an alert at 80%.

**Code checks.** Checkov: 119 checks passed, 26 rules are disabled with a reason in `.checkov.yaml`. Gitleaks looks for secrets on every push.

## Scaling and failures

| What happened | What the student sees | Why |
|---|---|---|
| A whole class came at once | It works | Lambda, DSQL and CloudFront scale by themselves. The limit is 10 concurrent Lambda executions in a new account; it is raised by request |
| An availability zone failed | It works | The subnets are in two zones, DSQL keeps copies in several zones |
| The main model is unavailable | The hint comes from the fallback | `GeminiClient` |
| Gemini is completely unavailable | A message that the AI service did not answer; tests and analysis work | Only the tutor needs AI |
| The quota is used up | A clear message, everything else works | `AiQuota` |
| Two submissions of one attempt | One counts | A transaction and a retry on conflict |
| A bad update | The old version | The `live` alias is returned to the previous version |
| The whole region failed | It does not work | There is no copy in another region |

## Limitations

- Login through Cognito is ready in the backend but not connected: all users are guests for now, and progress is not visible on another device.
- AI answers are not checked by a math engine, so they carry the label “Not verified”.
- Database backups are not configured.
- Tests are added through SQL, there is no screen for a teacher.
