/*
 * Замер скорости из браузера: так видно время вместе с дорогой до ученика.
 * Откройте сайт, вкладку «Консоль» в инструментах разработчика и вставьте этот файл целиком.
 *
 * Серии те же, что в measure.py: 50 открытий сайта, 200 запросов к API в 5 потоков, 50 подсказок ИИ по одной.
 * Время берём из Resource Timing: от начала запроса до последнего байта ответа. Фоновая вкладка его не искажает.
 * Итог печатается таблицей и лежит в window.measureResult, занимает около 6 минут.
 */
(async () => {
  const TARGET = { site: 1000, api: 1000, ai: 8000 }; // цели p95 из главы 2 отчёта, мс
  const TASKS = ['2x + 5 = 17', '3(x - 2) = 2x + 1', 'x^2 - 5x + 6 = 0', 'x^2 - 9 = 0', "f(x) = x^3 - 2x, f'(x) = ?",
    "f(x) = \\sin x, f'(x) = ?", '\\int_0^2 2x\\,dx', '\\int_0^1 3x^2\\,dx', '5x - 3 = 12', 'x^2 - 6x + 9 = 0'];
  const rows = { site: [], api: [], ai: [] };
  window.measureProgress = rows;
  window.measureResult = null;
  const startedAt = new Date().toISOString();
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  performance.setResourceTimingBufferSize(2000);
  performance.clearResourceTimings();
  let count = 0;

  /** Один запрос. Метка в адресе уникальна, по ней находим запись о времени. */
  async function timed(series, path, { method = 'GET', guest, json } = {}) {
    const url = new URL(path, location.origin);
    url.searchParams.set('measure', `${Date.now()}-${count++}`);
    const headers = { ...(guest && { 'X-Guest-Id': guest }), ...(json && { 'Content-Type': 'application/json' }) };
    let status = 0;
    let body = null;
    try {
      const res = await fetch(url, { method, headers, body: json && JSON.stringify(json), cache: 'no-store' });
      status = res.status;
      body = await res.text();
    } catch { /* сеть недоступна: status остаётся 0 */ }
    let entry;
    for (let i = 0; i < 20 && !(entry = performance.getEntriesByName(url.href)[0]); i++) await sleep(50);
    if (series) rows[series].push({ ms: entry ? entry.responseEnd - entry.startTime : NaN, status });
    return { status, body };
  }

  for (let i = 0; i < 50; i++) await timed('site', '/');

  await Promise.all(Array.from({ length: 5 }, async () => {
    const guest = crypto.randomUUID();
    for (let i = 0; i < 40; i++) {
      if (i % 4 === 3) await timed('api', '/api/problems', { method: 'POST', guest, json: { latex: TASKS[i % 10], topic: 'other' } });
      else await timed('api', i % 4 === 2 ? '/api/progress/errors-by-topic' : '/api/tests', { guest });
    }
  }));

  let guest = crypto.randomUUID();
  for (let i = 0; i < 50; i++) {
    if (i && i % 20 === 0) guest = crypto.randomUUID(); // не упереться в дневную квоту одного гостя
    const problem = await timed(null, '/api/problems', { method: 'POST', guest, json: { latex: TASKS[i % 10], topic: 'other' } });
    const start = Date.now();
    await timed('ai', `/api/problems/${JSON.parse(problem.body).id}/hints?level=${(i % 3) + 1}`, { method: 'POST', guest });
    await sleep(Math.max(0, 5000 - (Date.now() - start))); // бесплатный Gemini принимает около 15 запросов в минуту
  }

  const rank = (sorted, p) => Math.round(sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]);
  const series = {};
  for (const [name, list] of Object.entries(rows)) {
    const ok = list.filter((r) => r.status === 200).map((r) => r.ms).sort((a, b) => a - b);
    series[name] = { requests: list.length, ok: ok.length, errors: list.length - ok.length, target_p95_ms: TARGET[name] };
    if (ok.length) Object.assign(series[name], { p50_ms: rank(ok, 50), p95_ms: rank(ok, 95), max_ms: rank(ok, 100), target_met: rank(ok, 95) <= TARGET[name] });
  }
  window.measureResult = { url: location.origin, started_at: startedAt, from: 'browser', series };
  console.table(series);
  console.log(JSON.stringify(window.measureResult));
})();
