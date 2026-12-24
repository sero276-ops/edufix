# EduFix

ИИ-репетитор по математике. Ученик рисует задачу, сервис превращает её в формулу и помогает решить: сначала подсказка, потом один шаг, и только потом полное решение. Есть тесты с прокторингом и анализ ошибок по темам.

Финальный проект по курсу «Основы облачных технологий», IITU, 2026.

![Архитектура](docs/diagrams/architecture.png)

## Что внутри

| Папка | Что в ней |
|---|---|
| [`terraform/`](terraform) | Вся инфраструктура Google Cloud: 5 модулей, окружения dev и prod, state в Cloud Storage |
| [`src/application-code/backend`](src/application-code/backend) | Spring Boot 4, Java 21: API, прокторинг, вызов Gemini |
| [`src/application-code/frontend`](src/application-code/frontend) | React 19, TypeScript, Vite и nginx: сайт |
| [`src/deployment-scripts`](src/deployment-scripts) | Развёртывание одной командой, проверка и удаление |
| [`tests/`](tests) | 25 тестов API, 9 тестов в браузере, замер скорости и оценка ответов ИИ |
| [`docs/`](docs) | Архитектура, установка, эксплуатация, тестирование, стоимость, сценарий демонстрации |

## Быстрый старт

**Посмотреть интерфейс без установки:** [демо-версия](https://sero276-ops.github.io/edufix/). Она работает без сервера и без Gemini: данные хранятся в браузере, а разборы заготовлены только для примеров из курсов.

**Развернуть в Google Cloud.** Устанавливать ничего не нужно, всё работает в браузере:

[![Открыть в Cloud Shell](https://gstatic.com/cloudssh/images/open-btn.svg)](https://shell.cloud.google.com/cloudshell/editor?cloudshell_git_repo=https://github.com/sero276-ops/edufix.git&cloudshell_tutorial=docs/cloud-shell.md&show=terminal)

```bash
src/deployment-scripts/deploy.sh prod you@example.com
```

Скрипт спросит ключ Gemini, покажет план, создаст инфраструктуру, базу и сайт и напечатает публичный адрес. Подробно: [docs/setup-guide.md](docs/setup-guide.md).

**Запустить у себя:**

```bash
docker compose up -d                              # PostgreSQL 17
cd src/application-code/backend
DB_USER=edufix GEMINI_API_KEY=ваш_ключ ./mvnw spring-boot:run

cd src/application-code/frontend                  # в другом терминале
npm ci && npm run dev                             # http://localhost:3000
```

Без ключа Gemini работает всё, кроме подсказок и распознавания. Без бэкенда сайт предложит демо-режим.

## Проверка

```bash
src/deployment-scripts/check.sh                   # тесты API, замер скорости, ответы ИИ
```

Что проверяется и как читать результат: [docs/testing.md](docs/testing.md).

## Документация

- [Архитектура и решения](docs/architecture.md)
- [Установка с нуля](docs/setup-guide.md)
- [Эксплуатация: мониторинг, типовые проблемы, откат](docs/operations.md)
- [Тестирование и оценка ИИ](docs/testing.md)
- [Стоимость](docs/cost.md)
- [Промпты и параметры модели](docs/ai-prompts.md)
- [Сценарий демонстрации](docs/demo-script.md)

## Команда

| Участник | Роль |
|---|---|
| Anelya Amirova | Фронтенд |
| Turshakbaev Danial | Облако: Terraform, IAM, мониторинг |
| Yeskermes Dias | Бэкенд: API, база, интеграция с Gemini |
| Alimbay Azhar | Документация, тестирование, презентация |

Начальная версия бэкенда: [dsskrms/edufix-backend](https://github.com/dsskrms/edufix-backend).
