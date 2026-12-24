import os
import time
import uuid

import pytest
import requests

BASE = os.environ.get("BASE_URL", "http://localhost:8080").rstrip("/")
FAKE = os.environ.get("FAKE_GEMINI_URL", "").rstrip("/")


class Guest:
    """Посетитель сайта: у каждого свой X-Guest-Id, как в браузере."""

    def __init__(self):
        self.s = requests.Session()
        self.s.headers["X-Guest-Id"] = str(uuid.uuid4())

    def get(self, path, **kw):
        return self.s.get(BASE + path, timeout=40, **kw)

    def post(self, path, json=None, **kw):
        r = self.s.post(BASE + path, json=json, timeout=40, **kw)
        if r.status_code == 429 and "сразу" in r.text:   # лимит частоты nginx: ждём, как просит сообщение
            time.sleep(3)
            r = self.s.post(BASE + path, json=json, timeout=40, **kw)
        return r


@pytest.fixture
def guest():
    return Guest()


@pytest.fixture
def other():
    return Guest()


@pytest.fixture
def fake():
    """Адрес заглушки Gemini. На живом сайте таких проверок нет, тест пропускается."""
    if not FAKE:
        pytest.skip("нужна заглушка: FAKE_GEMINI_URL не задан")
    return FAKE
