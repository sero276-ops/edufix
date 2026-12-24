# Развернуть EduFix

<walkthrough-tutorial-duration duration="20"></walkthrough-tutorial-duration>

Эта подсказка открыта в Cloud Shell: терминал уже вошёл в ваш аккаунт Google, а код проекта скачан. Команды можно не печатать: нажмите на значок копирования в терминал у команды, потом Enter.

Понадобятся платёжный аккаунт (подойдёт бесплатный период) и ключ Gemini с <https://aistudio.google.com/apikey>.

## Запустить развёртывание

Замените почту на свою: на неё придут письма, если сайт сломается.

```sh
cd ~/cloudshell_open/edufix && src/deployment-scripts/deploy.sh prod you@example.com
```

По ходу скрипт попросит три вещи:

1. Окно Google спросит, можно ли терминалу работать от вашего имени: нажмите **Authorize**.
2. **Ключ Gemini**: вставьте и нажмите Enter. На экране он не появится, это нормально.
3. **Подтверждение плана**: введите `yes`.

Дольше всего собираются образы и запускается база. Если что-то прервалось, повторите ту же команду: она продолжит с того же места.

## Проверить сайт

В конце скрипт напечатает адрес. Откройте его в окне инкогнито и с телефона.

Собрать числа для отчёта (тесты, скорость, ответы ИИ), около 10 минут:

```sh
cd ~/cloudshell_open/edufix && src/deployment-scripts/check.sh
```

Скачать результаты архивом:

```sh
cd ~/cloudshell_open/edufix && tar czf ~/edufix-results.tgz dist && cloudshell download ~/edufix-results.tgz
```

## Готово

<walkthrough-conclusion-trophy></walkthrough-conclusion-trophy>

Дашборд, логи и типовые проблемы описаны в `docs/operations.md`. Удалить всё, включая базу:

```sh
cd ~/cloudshell_open/edufix && src/deployment-scripts/destroy.sh prod you@example.com
```
