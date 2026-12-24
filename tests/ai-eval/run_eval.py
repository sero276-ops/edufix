#!/usr/bin/env python3
"""Шаг 1 оценки ИИ: собирает ответы репетитора на 30 тестовых запросов.

  python3 tests/ai-eval/run_eval.py https://edufix-prod-web-xxxx.run.app

Ответы попадают в tests/results/ai-eval.csv (открывается в Excel и Numbers).
Два человека независимо ставят оценки 0, 1 или 2 в колонки rater1 и rater2,
потом score.py считает итог.
"""
import csv
import json
import pathlib
import sys
import time
import uuid

import requests

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "results" / "ai-eval.csv"
PAUSE = 5  # секунд: бесплатный Gemini принимает около 15 запросов в минуту
FIELDS = ["id", "type", "level", "task", "expected", "answer", "ms", "rater1", "rater2", "comment"]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    url = sys.argv[1].rstrip("/")
    if OUT.exists() and any(r["rater1"] or r["rater2"] for r in csv.DictReader(OUT.open(encoding="utf-8-sig"), delimiter=";")):
        sys.exit(f"В {OUT} уже есть оценки. Переименуйте файл, если нужен новый прогон.")

    s = requests.Session()
    s.headers["X-Guest-Id"] = str(uuid.uuid4())
    rows = []
    for q in json.loads((HERE / "questions.json").read_text(encoding="utf-8")):
        p = s.post(url + "/api/problems", json={"latex": q["task"], "topic": q["topic"]}, timeout=40)
        p.raise_for_status()
        t0 = time.perf_counter()
        r = s.post(f"{url}/api/problems/{p.json()['id']}/hints?level={q['level']}", timeout=40)
        ms = round((time.perf_counter() - t0) * 1000)
        answer = r.json().get("content") if r.status_code == 200 else f"ОШИБКА {r.status_code}: {r.text[:200]}"
        rows.append({k: q.get(k, "") for k in FIELDS} | {"answer": answer, "ms": ms})
        print(f"{q['id']:>2}/30  код {r.status_code}  {ms} мс  {q['task'][:50]}", flush=True)
        time.sleep(max(0, PAUSE - ms / 1000))

    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, FIELDS, delimiter=";")
        w.writeheader()
        w.writerows(rows)
    print(f"\nСохранено: {OUT}\nТеперь два проверяющих ставят оценки 0, 1 или 2 в rater1 и rater2.")


if __name__ == "__main__":
    main()
