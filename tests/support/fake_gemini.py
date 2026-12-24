#!/usr/bin/env python3
"""Заглушка Gemini для тестов без интернета и без расхода квоты.

Запуск:  python3 tests/support/fake_gemini.py 9090
Бэкенд:  GEMINI_BASE_URL=http://localhost:9090 GEMINI_API_KEY=test ./mvnw spring-boot:run

Слова в задаче управляют поведением:
  FAKE_429   основная модель отвечает 429, запасная работает
  FAKE_DOWN  обе модели отвечают 500
  FAKE_EMPTY основная модель отвечает пустым текстом
GET /last возвращает последний запрос: по нему тесты проверяют промпт и заголовки.
"""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LAST = {}

HINT = "Какое число нужно вычесть из обеих частей, чтобы слагаемое с $x$ осталось одно?"
STEP = "Вычтем $5$ из обеих частей: $2x = 12$."
SOLUTION = (
    "**Шаг 1.** Вычтем $5$ из обеих частей: $2x = 12$.\n\n"
    "**Шаг 2.** Разделим обе части на $2$: $x = 6$.\n\n"
    "**Проверка:** $2 \\cdot 6 + 5 = 17$.\n\n**Ответ:** $x = 6$."
)


def reply(prompt, has_image):
    if has_image:
        return "LATEX: 2x + 5 = 17\nTOPIC: linear_equations"
    if "Уровень 1" in prompt:
        return HINT
    if "Уровень 2" in prompt:
        return "Разделим обе части на $2$." if "уже видел" in prompt else STEP
    return SOLUTION


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        """HttpClient из Java не знает длину заранее и присылает тело частями (chunked)."""
        if self.headers.get("Transfer-Encoding", "").lower() != "chunked":
            return self.rfile.read(int(self.headers["Content-Length"]))
        data = b""
        while size := int(self.rfile.readline().split(b";")[0], 16):
            data += self.rfile.read(size)
            self.rfile.readline()
        self.rfile.readline()
        return data

    def do_GET(self):
        self._send(200, LAST)

    def do_POST(self):
        body = json.loads(self._body())
        model = self.path.split("/models/")[1].split(":")[0]
        parts = body["contents"][0]["parts"]
        prompt = parts[0]["text"]
        LAST.clear()
        LAST.update(path=self.path, model=model, body=body, key_header=self.headers.get("x-goog-api-key"))
        lite = "lite" in model
        if "FAKE_DOWN" in prompt:
            return self._send(500, {"error": {"code": 500, "status": "INTERNAL"}})
        if "FAKE_429" in prompt and lite:
            return self._send(429, {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED"}})
        text = "" if "FAKE_EMPTY" in prompt and lite else reply(prompt, len(parts) > 1)
        self._send(200, {"candidates": [{"content": {"role": "model", "parts": [{"text": text}]}, "finishReason": "STOP"}]})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 9090
    host = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1"   # 0.0.0.0, если заглушка сама в контейнере
    print(f"fake gemini on {host}:{port}", flush=True)
    ThreadingHTTPServer((host, port), Handler).serve_forever()
