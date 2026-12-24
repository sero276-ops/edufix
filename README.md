# EduFix

An AI math tutor. A student draws a problem, the service turns it into a formula and helps to solve it: first a hint, then one step, and only then the full solution. There are also proctored tests and an analysis of mistakes by topic. The interface is in Russian because it is made for school students in Kazakhstan.

**Website: https://d1dbgpdw78rzc7.cloudfront.net**

Final project for the course Fundamentals of Cloud Technologies (FCT 3305), IITU, 2026.

![Architecture](docs/diagrams/architecture.png)

## What is inside

| Folder | Contents |
|---|---|
| [`terraform/`](terraform) | The whole AWS infrastructure: 5 modules, dev and prod environments, state in S3 |
| [`src/application-code/backend`](src/application-code/backend) | Spring Boot 4, Java 21: API, proctoring, Gemini calls |
| [`src/application-code/frontend`](src/application-code/frontend) | React 19, TypeScript, Vite: the website |
| [`src/deployment-scripts`](src/deployment-scripts) | One-command deployment, checks and removal |
| [`tests/`](tests) | 25 API tests, 9 browser tests, speed measurement and AI answer evaluation |
| [`docs/`](docs) | Architecture, setup, operations, testing, cost, demonstration script |

## Quick start

**Deploy to AWS** (details: [docs/setup-guide.md](docs/setup-guide.md)):

```bash
src/deployment-scripts/deploy.sh prod you@example.com
```

The script asks for the Gemini key, creates the infrastructure, the database and the website, and prints the public address.

To do the same from a browser, without installing anything, run `src/deployment-scripts/cloudshell.sh prod you@example.com` in AWS CloudShell.

**Run locally:**

```bash
docker compose up -d                              # PostgreSQL 16
cd src/application-code/backend
DB_USER=edufix GEMINI_API_KEY=your_key ./mvnw spring-boot:run

cd src/application-code/frontend                  # in another terminal
npm ci && npm run dev                             # http://localhost:3000
```

Without a Gemini key everything works except hints and recognition. Without the backend the website offers a demo mode.

## Checks

```bash
pip install -r tests/requirements.txt
BASE_URL=https://dxxxx.cloudfront.net pytest tests/api
python3 tests/load/measure.py https://dxxxx.cloudfront.net
```

What is checked and how to read the results: [docs/testing.md](docs/testing.md). Results of 24 December 2026: [tests/results/2026-12-24](tests/results/2026-12-24).

## Documentation

- [Architecture and decisions](docs/architecture.md)
- [Setup from scratch](docs/setup-guide.md)
- [Operations: monitoring, common problems, rollback](docs/operations.md)
- [Testing and AI evaluation](docs/testing.md)
- [Cost](docs/cost.md)
- [Prompts and model parameters](docs/ai-prompts.md)
- [Demonstration script and questions](docs/demo-script.md)

## Team

| Member | Role |
|---|---|
| Anelya Amirova | Frontend |
| Turshakbaev Danial | Cloud: Terraform, IAM, monitoring |
| Yeskermes Dias | Backend: API, database, Gemini integration |
| Alimbay Azhar | Documentation, testing, presentation |

First version of the backend: [dsskrms/edufix-backend](https://github.com/dsskrms/edufix-backend).
