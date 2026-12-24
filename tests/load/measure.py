#!/usr/bin/env python3
"""Замер времени ответа развёрнутого сайта: p50, p95 и доля ошибок.

  python3 tests/load/measure.py https://dxxxx.cloudfront.net

Три серии:
  site  50 открытий главной страницы через CloudFront
  api   200 запросов к API без ИИ, 5 одновременных: список тестов, анализ ошибок, новая задача
  ai    50 подсказок репетитора по одной, с паузой: бесплатный Gemini принимает около 15 запросов в минуту

Результат печатается таблицей и сохраняется в tests/results/load.json.
"""
import argparse
import json
import math
import pathlib
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import requests

OUT = pathlib.Path(__file__).resolve().parents[1] / "results" / "load.json"
# Цели из главы 2 отчёта, мс
TARGET_P95 = {"site": 1000, "api": 1000, "ai": 8000}
TASKS = [
    "2x + 5 = 17", "3(x - 2) = 2x + 1", "x^2 - 5x + 6 = 0", "x^2 - 9 = 0", "f(x) = x^3 - 2x, f'(x) = ?",
    "f(x) = \\sin x, f'(x) = ?", "\\int_0^2 2x\\,dx", "\\int_0^1 3x^2\\,dx", "5x - 3 = 12", "x^2 - 6x + 9 = 0",
]


def percentile(values, p):
    """Ближайший ранг: значение, которое не превышают p процентов замеров."""
    s = sorted(values)
    return s[max(0, math.ceil(p / 100 * len(s)) - 1)]


def timed(session, method, url, **kw):
    t0 = time.perf_counter()
    try:
        r = session.request(method, url, timeout=40, **kw)
        code = r.status_code
        r.content  # время считаем до последнего байта ответа
    except requests.RequestException:
        code = 0
    return (time.perf_counter() - t0) * 1000, code


def guest():
    s = requests.Session()
    s.headers["X-Guest-Id"] = str(uuid.uuid4())
    return s


def series_site(url, n):
    s = guest()
    return [timed(s, "GET", url + "/") for _ in range(n)]


def series_api(url, n, workers):
    def worker(k):
        s, out = guest(), []
        for i in range(k):
            if i % 4 == 3:
                out.append(timed(s, "POST", url + "/api/problems", json={"latex": TASKS[i % 10], "topic": "other"}))
            elif i % 4 == 2:
                out.append(timed(s, "GET", url + "/api/progress/errors-by-topic"))
            else:
                out.append(timed(s, "GET", url + "/api/tests"))
        return out

    with ThreadPoolExecutor(workers) as pool:
        return [x for part in pool.map(worker, [n // workers] * workers) for x in part]


def series_ai(url, n, pause):
    out = []
    s = guest()
    for i in range(n):
        if i and i % 20 == 0:
            s = guest()  # не упереться в дневную квоту одного гостя
        r = s.post(url + "/api/problems", json={"latex": TASKS[i % len(TASKS)], "topic": "other"}, timeout=40)
        level = i % 3 + 1
        out.append(timed(s, "POST", f"{url}/api/problems/{r.json()['id']}/hints?level={level}"))
        print(f"  ИИ {i + 1}/{n}: уровень {level}, код {out[-1][1]}, {out[-1][0]:.0f} мс", flush=True)
        time.sleep(max(0, pause - out[-1][0] / 1000))
    return out


def summary(name, rows):
    ok = [ms for ms, code in rows if code == 200]
    res = {"requests": len(rows), "ok": len(ok), "errors": len(rows) - len(ok), "target_p95_ms": TARGET_P95[name]}
    if ok:
        res.update(p50_ms=round(percentile(ok, 50)), p95_ms=round(percentile(ok, 95)), max_ms=round(max(ok)))
        res["target_met"] = res["p95_ms"] <= res["target_p95_ms"]
    return res


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("url")
    a.add_argument("--ai", type=int, default=50, help="число запросов к ИИ, 0 чтобы пропустить")
    a.add_argument("--api", type=int, default=200)
    a.add_argument("--site", type=int, default=50)
    a.add_argument("--workers", type=int, default=5)
    a.add_argument("--pause", type=float, default=5, help="секунд между началами запросов к ИИ")
    args = a.parse_args()
    url = args.url.rstrip("/")

    result = {"url": url, "started_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "series": {}}
    print("Главная страница"); result["series"]["site"] = summary("site", series_site(url, args.site))
    print("API без ИИ"); result["series"]["api"] = summary("api", series_api(url, args.api, args.workers))
    if args.ai:
        print("ИИ-репетитор"); result["series"]["ai"] = summary("ai", series_ai(url, args.ai, args.pause))

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n{'серия':<8}{'запросов':>9}{'ошибок':>8}{'p50, мс':>9}{'p95, мс':>9}{'цель p95':>10}")
    for name, r in result["series"].items():
        print(f"{name:<8}{r['requests']:>9}{r['errors']:>8}{r.get('p50_ms', '-'):>9}{r.get('p95_ms', '-'):>9}{r['target_p95_ms']:>10}")
    print(f"\nСохранено: {OUT}")


if __name__ == "__main__":
    main()
