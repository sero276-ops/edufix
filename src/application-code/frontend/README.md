# EduFix website

React 19, TypeScript, Vite. A student dashboard and three main features: **drawing a problem with recognition**, a **step-by-step AI tutor** and **proctored tests**. The interface is in Russian.

## Running

```bash
npm ci
npm run dev          # http://localhost:3000, /api requests go to localhost:8080
```

To use another backend address, set the `BACKEND_URL` variable (see `.env.example`).

**Demo mode.** If the server does not respond, a «Демо-режим» button appears at the top: the data is stored in the browser and the tutor's answers are prepared in advance. It is a backup for the defence. A build that opens in demo mode at once: `npm run build:demo`.

## Sections

| Section | What it does | API |
|---|---|---|
| Главная (Home) | Statistics, latest results, mistake analysis, problem input | `GET /progress/errors-by-topic`, `POST /problems` |
| Мои дисциплины (Subjects) | Algebra and calculus: topics, share of mistakes, progress | `GET /tests`, `GET /progress/errors-by-topic` |
| Анализ ошибок (Mistake analysis) | Weak and strong topics, a study plan | `GET /progress/errors-by-topic` |
| Курсы (Courses) | 4 courses of 4 lessons with formulas | none, the content is in the frontend |
| ИИ-ассистент (AI tutor) | Canvas, photo or text, formula check, three levels of help | `POST /problems/recognize`, `POST /problems`, `POST /problems/{id}/hints` |
| Тесты (Tests) | Rules, test room, result, history | `GET /tests`, `POST /tests/{id}/start`, `/attempts/{id}/...` |
| Прогресс (Progress) | A chart of results, hints by level | none, the history is in the browser |
| Настройки (Settings) | Name, passing score, theme, demo mode | `GET /ping` |

## Who the user is

On the first visit the browser creates a random UUID and sends it in the `X-Guest-Id` header. The server uses it to tell students apart. The name from the settings stays in the browser and is not sent to the server.

## Proctoring: the browser reports, the server decides

| Event | What the website does | Result |
|---|---|---|
| The tab is closed | `fetch` with `keepalive` still goes out after closing | Cancelled at once |
| The internet is lost or the browser crashed | The signal sent every 10 seconds does not arrive | The server cancels the attempt after 30 seconds |
| The student switched tabs | Warning 1 of 3, 2 of 3, a cancellation request the third time | Cancelled |
| The student left for another page | A question whether to leave the test | Cancelled if they leave |
| Time is up | The answers are sent 2 seconds before the end | Submitted or marked as out of time |

## Structure

```
src/
  api/          types.ts (contract), live.ts (requests), mock.ts (demo mode), guest.ts (guest), errors.ts (error texts)
  store/app.ts  settings, history of attempts and problems, courses, notifications (zustand + localStorage)
  content/      courses, lessons, subjects
  components/   page frame and shared elements
  pages/        pages, assistant/ and tests/
  hooks/        API requests, starting a test, theme
```

## Build

```bash
npm run build        # dist/, static files for S3 and CloudFront
```

`src/deployment-scripts/deploy-frontend.sh` uploads the build. On the deployed website the API is available at the same address under `/api`, so CORS and separate settings are not needed.
