# Бэкенд EduFix

Spring Boot 4, Java 21, JdbcClient без ORM. Локально работает с PostgreSQL 16, в AWS с Aurora DSQL.

| Класс | За что отвечает |
|---|---|
| `ExamController` | Тесты и прокторинг: старт, сигнал раз в 10 секунд, аннулирование, отправка |
| `ProblemController` | Задачи: распознавание, создание, три уровня помощи |
| `ProgressController` | Ошибки по темам |
| `GeminiClient`, `Prompts` | Вызов модели с таймаутом и запасной моделью, тексты промптов |
| `GeminiKey` | Ключ из переменной окружения или SSM Parameter Store |
| `AiQuota` | Дневной лимит обращений к ИИ на ученика и на сервис |
| `CurrentUser` | Кто делает запрос: JWT от Cognito или гость по `X-Guest-Id` |
| `DbRetry` | Повтор при конфликте транзакций (ошибка 40001 в Aurora DSQL) |

## Запуск

```bash
docker compose up -d        # из корня репозитория
DB_USER=edufix GEMINI_API_KEY=ваш_ключ ./mvnw spring-boot:run
```

Если база уже была создана прошлой версией, новые таблица и колонка добавятся сами.

## API

| Метод и путь | Что делает |
|---|---|
| `GET /api/ping` | Проверка, что сервис жив |
| `GET /api/tests` | Список тестов |
| `POST /api/tests/{id}/start` | Начать попытку, вернуть вопросы без ответов |
| `POST /api/attempts/{id}/heartbeat` | Сигнал от браузера. Нет 30 секунд: попытка аннулирована |
| `POST /api/attempts/{id}/annul` | Аннулировать: вкладку закрыли или ушли со страницы |
| `GET /api/attempts/{id}` | Статус и балл |
| `POST /api/attempts/{id}/submit` | Отправить ответы. Второй раз: 409 |
| `POST /api/problems/recognize` | Картинка в формулу LaTeX |
| `POST /api/problems` | Задача текстом |
| `GET /api/problems/{id}` | Получить задачу |
| `POST /api/problems/{id}/hints?level=1..3` | Подсказка, следующий шаг, полное решение |
| `GET /api/progress/errors-by-topic` | Ошибки по темам |

## Настройки

| Переменная | По умолчанию | Зачем |
|---|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | локальный PostgreSQL | База |
| `GEMINI_API_KEY` | пусто | Ключ для локального запуска |
| `GEMINI_KEY_PARAMETER` | пусто | Имя параметра SSM с ключом, задаёт Terraform |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite`, `gemini-3.8-flash` | Модели |
| `AI_DAILY_LIMIT_PER_USER`, `AI_DAILY_LIMIT_TOTAL` | 40, 400 | Дневные лимиты ИИ |
| `AUTH_ENABLED`, `JWK_SET_URI` | `false` | Вход через Cognito, когда появится пул пользователей |
| `SPRING_PROFILES_ACTIVE` | пусто | `aws` включает `application-aws.yml` |
