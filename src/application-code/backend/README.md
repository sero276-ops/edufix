# EduFix backend

Spring Boot 4, Java 21, JdbcClient without an ORM. It runs with PostgreSQL 16 locally and with Aurora DSQL on AWS.

| Class | Responsibility |
|---|---|
| `ExamController` | Tests and proctoring: start, a signal every 10 seconds, cancellation, submission |
| `ProblemController` | Problems: recognition, creation, three levels of help |
| `ProgressController` | Mistakes by topic |
| `GeminiClient`, `Prompts` | Model calls with a timeout and a fallback model, prompt texts |
| `GeminiKey` | The key from an environment variable or SSM Parameter Store |
| `AiQuota` | Daily limit of AI requests per student and for the service |
| `CurrentUser` | Who sends the request: a JWT from Cognito or a guest by `X-Guest-Id` |
| `DbRetry` | Retry on a transaction conflict (error 40001 in Aurora DSQL) |

## Running

```bash
docker compose up -d        # from the repository root
DB_USER=edufix GEMINI_API_KEY=your_key ./mvnw spring-boot:run
```

If the database was created by an earlier version, the new table and column are added automatically.

## API

| Method and path | What it does |
|---|---|
| `GET /api/ping` | Check that the service is alive |
| `GET /api/tests` | List of tests |
| `POST /api/tests/{id}/start` | Start an attempt, return questions without answers |
| `POST /api/attempts/{id}/heartbeat` | A signal from the browser. No signal for 30 seconds: the attempt is cancelled |
| `POST /api/attempts/{id}/annul` | Cancel: the tab was closed or the student left the page |
| `GET /api/attempts/{id}` | Status and score |
| `POST /api/attempts/{id}/submit` | Submit the answers. The second time: 409 |
| `POST /api/problems/recognize` | A picture into a LaTeX formula |
| `POST /api/problems` | A problem as text |
| `GET /api/problems/{id}` | Get a problem |
| `POST /api/problems/{id}/hints?level=1..3` | A hint, the next step, the full solution |
| `GET /api/progress/errors-by-topic` | Mistakes by topic |

## Settings

| Variable | Default | Purpose |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | local PostgreSQL | Database |
| `GEMINI_API_KEY` | empty | Key for a local run |
| `GEMINI_KEY_PARAMETER` | empty | Name of the SSM parameter with the key, set by Terraform |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite`, `gemini-3.8-flash` | Models |
| `AI_DAILY_LIMIT_PER_USER`, `AI_DAILY_LIMIT_TOTAL` | 40, 400 | Daily AI limits |
| `AUTH_ENABLED`, `JWK_SET_URI` | `false` | Login through Cognito, when a user pool appears |
| `SPRING_PROFILES_ACTIVE` | empty | `aws` turns on `application-aws.yml` |
