"""Проверки сайта в настоящем браузере (Playwright).

  pip install -r tests/requirements.txt && playwright install chromium
  BASE_URL=https://dxxxx.cloudfront.net pytest tests/e2e
"""
import os

import pytest
from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3000").rstrip("/")
PAGES = ["/dashboard", "/disciplines", "/analysis", "/courses", "/assistant", "/tests", "/progress", "/settings"]
SWITCH = """state => {
  Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => state});
  document.dispatchEvent(new Event('visibilitychange'));
}"""

# «2x + 5 = 17» от руки: линии из точек, ширина строки 5.1, высота цифры 1. Настоящий Gemini это читает
HANDWRITING = [
    [(0, .25), (.1, .05), (.3, 0), (.5, .08), (.55, .25), (.45, .45), (.2, .75), (0, 1), (.6, 1)],
    [(.8, .4), (1.3, 1)], [(1.3, .4), (.8, 1)],
    [(1.85, .35), (1.85, .85)], [(1.6, .6), (2.1, .6)],
    [(2.9, 0), (2.5, 0), (2.45, .42), (2.7, .36), (2.9, .5), (2.95, .7), (2.8, .95), (2.55, 1), (2.4, .9)],
    [(3.2, .5), (3.7, .5)], [(3.2, .72), (3.7, .72)],
    [(4, .2), (4.2, 0), (4.2, 1)], [(4.5, 0), (5.05, 0), (4.7, 1)],
]


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--no-sandbox"])
        yield b
        b.close()


@pytest.fixture
def page(browser):
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, locale="ru-RU")
    pg = ctx.new_page()
    pg.problems = []
    pg.on("pageerror", lambda e: pg.problems.append(str(e)))
    pg.on("console", lambda m: pg.problems.append(m.text) if m.type == "error" else None)
    yield pg
    ctx.close()


def begin_test(page, title):
    page.goto(BASE + "/tests")
    page.locator(".test-card", has_text=title).get_by_role("button").click()
    page.get_by_label("Я понимаю правила и готов начать").check()
    page.get_by_role("button", name="Начать", exact=True).click()
    page.locator(".answer-input").first.wait_for()


def test_u1_every_page_opens_by_direct_link(page):
    for path in PAGES:
        page.goto(BASE + path)
        expect(page.locator("h1").first).to_be_visible()
    assert page.problems == []


def test_u2_draw_to_solve(page):
    page.goto(BASE + "/assistant")
    canvas = page.get_by_label("Холст для рукописной задачи")
    canvas.scroll_into_view_if_needed()
    box = canvas.bounding_box()
    unit = box["width"] * 0.8 / 5.1
    for line in HANDWRITING:
        points = [(box["x"] + box["width"] * 0.1 + x * unit, box["y"] + box["height"] * 0.35 + y * unit * 1.3) for x, y in line]
        page.mouse.move(*points[0])
        page.mouse.down()
        for point in points[1:]:
            page.mouse.move(*point, steps=4)
        page.mouse.up()
    page.get_by_role("button", name="Распознать", exact=True).click()
    confirm = page.get_by_role("button", name="Всё верно — к разбору")
    confirm.wait_for(timeout=40_000)
    expect(page.locator("main, body").first).to_contain_text("17")   # распозналась та же задача, что нарисована
    confirm.click()
    page.locator(".level-btn").first.click()
    expect(page.locator(".hint-card:not(.thinking)")).to_have_count(1, timeout=40_000)


def test_u3_three_levels_of_help(page):
    page.goto(BASE + "/assistant?tab=text")
    page.locator("#problem-text").fill("2x + 5 = 17")
    page.get_by_role("button", name="Начать разбор").click()
    cards = page.locator(".hint-card:not(.thinking)")
    page.locator(".level-btn").nth(0).click()
    expect(cards).to_have_count(1, timeout=40_000)
    page.locator(".level-btn").nth(1).click()
    expect(cards).to_have_count(2, timeout=40_000)
    page.locator(".level-btn").nth(2).click()
    page.get_by_role("button", name="Показать решение").click()
    expect(cards).to_have_count(3, timeout=40_000)
    expect(cards.last).to_contain_text("Ответ")


def test_u4_pass_a_test(page):
    begin_test(page, "Линейные уравнения")
    for field, value in zip(page.locator(".answer-input").all(), ["6", "3", "14"]):
        field.fill(value)
    page.get_by_role("button", name="Завершить", exact=True).click()
    page.get_by_role("button", name="Отправить", exact=True).click()
    expect(page.locator(".result-hero")).to_contain_text("3 из 3")


def test_u5_closed_tab_annuls_the_attempt(page):
    begin_test(page, "Производные")
    url, ctx = page.url, page.context
    page.close(run_before_unload=False)
    again = ctx.new_page()
    again.goto(url)
    expect(again.locator(".result-hero")).to_contain_text("ннулирован", timeout=10_000)


def test_u6_third_tab_switch_annuls_the_attempt(page):
    begin_test(page, "Квадратные уравнения")
    for i in (1, 2):
        page.evaluate(SWITCH, "hidden")
        page.evaluate(SWITCH, "visible")
        expect(page.get_by_role("heading", name=f"Предупреждение {i} из 3")).to_be_visible()
        page.get_by_role("button", name="Понятно, продолжить").click()
    page.evaluate(SWITCH, "hidden")
    page.evaluate(SWITCH, "visible")
    expect(page.locator(".result-hero")).to_contain_text("ннулирован", timeout=10_000)


def test_u7_leaving_the_test_asks_first(page):
    begin_test(page, "Определённые интегралы")
    page.get_by_role("link", name="Курсы").first.click()
    expect(page.get_by_role("heading", name="Выйти из теста?")).to_be_visible()
    page.get_by_role("button", name="Остаться").click()
    expect(page.locator(".answer-input").first).to_be_visible()


def test_u8_phone_has_no_horizontal_scroll(browser):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="ru-RU")
    page = ctx.new_page()
    for path in PAGES:
        page.goto(BASE + path)
        page.locator("h1").first.wait_for()
        extra = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert extra <= 0, f"{path}: {extra}px"
    ctx.close()


def test_u9_site_works_without_server(page):
    page.route("**/api/**", lambda r: r.abort())
    page.goto(BASE + "/dashboard")
    page.get_by_role("button", name="Демо-режим").first.click()
    page.goto(BASE + "/tests")
    expect(page.locator(".test-card")).to_have_count(4)
