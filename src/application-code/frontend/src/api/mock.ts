/**
 * Демо-режим: тот же контракт, что у edufix-backend, но «сервер» живёт в localStorage.
 * Правила прокторинга повторяют ExamController: нет heartbeat 30 с → ANNULLED,
 * время вышло → EXPIRED, проверка ответов — trim + lowercase без пробелов.
 */
import { COURSES } from '../content/courses';
import { useApp, type AttemptRecord, type CourseProgress, type ProblemRecord } from '../store/app';
import { ApiError } from './errors';
import type { Api, AttemptDto, AttemptStatus, HintDto, ProblemDto, TestDto, TopicErrorsDto } from './types';

interface MQuestion {
  id: string;
  test_id: string;
  latex: string;
  answer: string;
  points: number;
}
interface MAttempt {
  id: string;
  test_id: string;
  status: AttemptStatus;
  started_at: number;
  last_heartbeat: number;
  score: number | null;
}
interface MAnswer {
  attempt_id: string;
  question_id: string;
  value: string;
  is_correct: boolean;
}
interface MProblem {
  id: string;
  latex: string;
  topic: string;
  status: string;
}
interface DB {
  tests: TestDto[];
  questions: MQuestion[];
  attempts: MAttempt[];
  answers: MAnswer[];
  problems: MProblem[];
}

const KEY = 'edufix-mock-db';
const DAY = 86_400_000;

const TESTS: TestDto[] = [
  { id: '11111111-1111-1111-1111-111111111111', title: 'Линейные уравнения', topic: 'linear_equations', time_limit_s: 300, strict_mode: true },
  { id: '22222222-2222-2222-2222-222222222222', title: 'Квадратные уравнения', topic: 'quadratic_equations', time_limit_s: 420, strict_mode: true },
  { id: '33333333-3333-3333-3333-333333333333', title: 'Производные', topic: 'derivatives', time_limit_s: 420, strict_mode: true },
  { id: '44444444-4444-4444-4444-444444444444', title: 'Определённые интегралы', topic: 'integrals', time_limit_s: 480, strict_mode: true },
];

const Q = (id: string, test_id: string, latex: string, answer: string): MQuestion => ({ id, test_id, latex, answer, points: 1 });
const [T1, T2, T3, T4] = TESTS.map((t) => t.id);
const QUESTIONS: MQuestion[] = [
  Q('a0000000-0000-0000-0000-000000000001', T1, '2x + 5 = 17, x = ?', '6'),
  Q('a0000000-0000-0000-0000-000000000002', T1, '3x - 9 = 0, x = ?', '3'),
  Q('a0000000-0000-0000-0000-000000000003', T1, 'x/2 = 7, x = ?', '14'),
  Q('b0000000-0000-0000-0000-000000000001', T2, 'x^2 - 9 = 0,\\; x > 0,\\; x = ?', '3'),
  Q('b0000000-0000-0000-0000-000000000002', T2, 'x^2 - 7x + 10 = 0,\\; \\text{больший корень } x = ?', '5'),
  Q('b0000000-0000-0000-0000-000000000003', T2, 'x^2 + 4x + 1 = 0,\\; D = ?', '12'),
  Q('b0000000-0000-0000-0000-000000000004', T2, 'x^2 + 6x + 9 = 0,\\; x = ?', '-3'),
  Q('c0000000-0000-0000-0000-000000000001', T3, "f(x) = x^3,\\; f'(2) = ?", '12'),
  Q('c0000000-0000-0000-0000-000000000002', T3, "f(x) = 5x^2 - 3x,\\; f'(1) = ?", '7'),
  Q('c0000000-0000-0000-0000-000000000003', T3, "f(x) = \\sin x,\\; f'(0) = ?", '1'),
  Q('c0000000-0000-0000-0000-000000000004', T3, "f(x) = e^{2x},\\; f'(0) = ?", '2'),
  Q('d0000000-0000-0000-0000-000000000001', T4, '\\int_0^2 2x\\,dx = ?', '4'),
  Q('d0000000-0000-0000-0000-000000000002', T4, '\\int_0^3 x^2\\,dx = ?', '9'),
  Q('d0000000-0000-0000-0000-000000000003', T4, '\\int_1^e \\frac{1}{x}\\,dx = ?', '1'),
  Q('d0000000-0000-0000-0000-000000000004', T4, '\\int_0^{\\pi} \\sin x\\,dx = ?', '2'),
];

const uid = () => crypto.randomUUID();
const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replaceAll(' ', '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms + Math.random() * ms * 0.5));

// localStorage может быть недоступен (приватный режим, песочница) — тогда держим базу в памяти.
let memory: string | null = null;
const store = {
  get: () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return memory;
    }
  },
  set: (v: string) => {
    try {
      localStorage.setItem(KEY, v);
    } catch {
      memory = v;
    }
  },
  remove: () => {
    memory = null;
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

function load(): DB {
  const raw = store.get();
  if (raw) {
    try {
      return JSON.parse(raw) as DB;
    } catch {
      /* пересоздадим */
    }
  }
  return seed();
}

function save(db: DB) {
  store.set(JSON.stringify(db));
}

/** Первичное заполнение: несколько прошлых попыток, чтобы в демо было что показать. */
function seed(): DB {
  const db: DB = { tests: TESTS, questions: QUESTIONS, attempts: [], answers: [], problems: [] };
  const now = Date.now();
  const history: { test: string; daysAgo: number; given: string[] }[] = [
    { test: T1, daysAgo: 19, given: ['6', '3', '14'] },
    { test: T2, daysAgo: 12, given: ['3', '2', '12', '3'] },
    { test: T3, daysAgo: 6, given: ['12', '7', '1', '1'] },
    { test: T4, daysAgo: 2, given: ['4', '3', '0', '1'] },
  ];
  const records: AttemptRecord[] = [];
  for (const h of history) {
    const id = uid();
    const qs = QUESTIONS.filter((q) => q.test_id === h.test);
    const started = now - h.daysAgo * DAY - 3_600_000;
    let score = 0;
    const answers: Record<string, string> = {};
    qs.forEach((q, i) => {
      const ok = norm(h.given[i]) === norm(q.answer);
      if (ok) score += q.points;
      answers[q.id] = h.given[i];
      db.answers.push({ attempt_id: id, question_id: q.id, value: h.given[i], is_correct: ok });
    });
    db.attempts.push({ id, test_id: h.test, status: 'SUBMITTED', started_at: started, last_heartbeat: started, score });
    const t = TESTS.find((x) => x.id === h.test)!;
    records.push({
      attemptId: id,
      testId: t.id,
      title: t.title,
      topic: t.topic,
      strict: t.strict_mode,
      startedAt: started,
      timeLimitS: t.time_limit_s,
      maxScore: qs.reduce((n, q) => n + q.points, 0),
      questions: qs.map(({ id: qid, latex, points }) => ({ id: qid, latex, points })),
      answers,
      status: 'SUBMITTED',
      score,
      finishedAt: started + 180_000,
      warnings: 0,
      mode: 'mock',
    });
  }

  const pid = uid();
  db.problems.push({ id: pid, latex: '2x + 5 = 17', topic: 'linear_equations', status: 'NEW' });
  const problems: ProblemRecord[] = [
    {
      id: pid,
      latex: '2x + 5 = 17',
      topic: 'linear_equations',
      createdAt: now - DAY,
      source: 'canvas',
      hints: [tutor('2x + 5 = 17', 1)],
      mode: 'mock',
    },
  ];

  const lessonIds = (cid: string, n: number) => COURSES.find((c) => c.id === cid)!.lessons.slice(0, n).map((l) => l.id);
  const courses: Record<string, CourseProgress> = {
    linear: { startedAt: now - 20 * DAY, completed: lessonIds('linear', 4), completedAt: now - 15 * DAY },
    quadratic: { startedAt: now - 10 * DAY, completed: lessonIds('quadratic', 2) },
    derivatives: { startedAt: now - 7 * DAY, completed: lessonIds('derivatives', 3) },
    integrals: { startedAt: now - 2 * DAY, completed: lessonIds('integrals', 1) },
  };

  save(db);
  // Клиентская история (то, что фронтенд помнит о попытках) — в общий стор.
  queueMicrotask(() => useApp.getState().importDemo({ attempts: records, problems, courses }));
  return db;
}

export function resetMockDb() {
  store.remove();
}

function refresh(db: DB, a: MAttempt) {
  if (a.status !== 'IN_PROGRESS') return;
  const now = Date.now();
  if (a.last_heartbeat < now - 30_000) a.status = 'ANNULLED';
  else {
    const t = db.tests.find((x) => x.id === a.test_id);
    if (t && a.started_at + t.time_limit_s * 1000 < now) a.status = 'EXPIRED';
  }
}

function findAttempt(db: DB, id: string): MAttempt {
  const a = db.attempts.find((x) => x.id === id);
  if (!a) throw new ApiError(404, 'Попытка не найдена');
  return a;
}

const dto = (a: MAttempt): AttemptDto => ({ id: a.id, test_id: a.test_id, status: a.status, score: a.score });

function annulNow(id: string) {
  const db = load();
  const a = db.attempts.find((x) => x.id === id);
  if (a && a.status === 'IN_PROGRESS') {
    a.status = 'ANNULLED';
    save(db);
  }
}

// ---------- демо-репетитор ----------
const CANNED: Record<string, [string, string, string]> = {
  '2x+5=17': [
    'Какое число нужно вычесть из обеих частей, чтобы слагаемое с $x$ осталось одно?',
    'Вычтем $5$ из обеих частей: $2x + 5 - 5 = 17 - 5$, то есть $2x = 12$.',
    '**Шаг 1.** Вычтем $5$ из обеих частей: $2x = 12$.\n\n**Шаг 2.** Разделим обе части на $2$: $x = 6$.\n\n**Проверка:** $2 \\cdot 6 + 5 = 17$ ✓\n\n**Ответ:** $x = 6$.',
  ],
  'x^2-5x+6=0': [
    'Это полное квадратное уравнение. Чему равны коэффициенты $a$, $b$ и $c$? Что можно посчитать по ним?',
    'Посчитаем дискриминант: $D = b^2 - 4ac = (-5)^2 - 4 \\cdot 1 \\cdot 6 = 1$.',
    '**Шаг 1.** $a = 1,\\ b = -5,\\ c = 6$.\n\n**Шаг 2.** $D = 25 - 24 = 1 > 0$ — два корня.\n\n**Шаг 3.** $x_{1,2} = \\dfrac{5 \\pm 1}{2}$, откуда $x_1 = 2$, $x_2 = 3$.\n\n**Проверка по Виета:** $2 + 3 = 5$, $2 \\cdot 3 = 6$ ✓\n\n**Ответ:** $x = 2$ или $x = 3$.',
  ],
};

function tutor(latex: string, level: 1 | 2 | 3): HintDto {
  const key = norm(latex).replace(/\\[,;!]/g, '');
  const canned = CANNED[key];
  const content = canned
    ? canned[level - 1]
    : [
        `Посмотрите на задачу $${latex}$: к какой теме она относится и какое правило из этой темы здесь применить первым?`,
        'Сделайте одно преобразование, которое упрощает выражение: перенесите слагаемые, раскройте скобки или примените правило из таблицы — и запишите получившееся выражение.',
        `В демо-режиме подробное решение есть только для примеров из курсов. Подключите бэкенд с ключом Gemini, чтобы репетитор разобрал $${latex}$ по шагам.`,
      ][level - 1];
  return { level, content, verified: false };
}

export const mockApi: Api = {
  async ping() {
    await sleep(80);
    return { status: 'ok' };
  },
  async listTests() {
    await sleep(200);
    return load().tests;
  },
  async startTest(testId) {
    await sleep(300);
    const db = load();
    if (!db.tests.some((t) => t.id === testId)) throw new ApiError(404, 'Тест не найден');
    const now = Date.now();
    const a: MAttempt = { id: uid(), test_id: testId, status: 'IN_PROGRESS', started_at: now, last_heartbeat: now, score: null };
    db.attempts.push(a);
    save(db);
    const questions = db.questions.filter((q) => q.test_id === testId).map(({ id, latex, points }) => ({ id, latex, points }));
    return { attemptId: a.id, questions };
  },
  async heartbeat(id) {
    await sleep(60);
    const db = load();
    const a = findAttempt(db, id);
    refresh(db, a);
    if (a.status === 'IN_PROGRESS') a.last_heartbeat = Date.now();
    save(db);
    return dto(a);
  },
  async annul(id) {
    await sleep(120);
    const db = load();
    const a = findAttempt(db, id);
    if (a.status === 'IN_PROGRESS') a.status = 'ANNULLED';
    save(db);
    return dto(a);
  },
  annulOnUnload(id) {
    annulNow(id);
  },
  async getAttempt(id) {
    await sleep(100);
    const db = load();
    const a = findAttempt(db, id);
    refresh(db, a);
    save(db);
    return dto(a);
  },
  async submit(id, answers) {
    await sleep(400);
    const db = load();
    const a = findAttempt(db, id);
    refresh(db, a);
    if (a.status !== 'IN_PROGRESS') {
      save(db);
      throw new ApiError(409, `Попытка уже ${a.status}`);
    }
    let score = 0;
    for (const q of db.questions.filter((x) => x.test_id === a.test_id)) {
      const value = answers[q.id] ?? '';
      const ok = norm(value) === norm(q.answer);
      if (ok) score += q.points;
      db.answers.push({ attempt_id: id, question_id: q.id, value, is_correct: ok });
    }
    a.status = 'SUBMITTED';
    a.score = score;
    save(db);
    return dto(a);
  },
  async recognize(imageBase64) {
    await sleep(1200);
    if (!imageBase64) throw new ApiError(422, 'Не удалось распознать');
    const db = load();
    const p: MProblem = { id: uid(), latex: '2x + 5 = 17', topic: 'linear_equations', status: 'NEW' };
    db.problems.push(p);
    save(db);
    return { id: p.id, latex: p.latex, topic: p.topic };
  },
  async createProblem(latex, topic) {
    await sleep(250);
    if (!latex.trim()) throw new ApiError(400, 'latex пустой');
    const db = load();
    const p: MProblem = { id: uid(), latex, topic: topic || 'other', status: 'NEW' };
    db.problems.push(p);
    save(db);
    return { id: p.id, latex: p.latex, topic: p.topic };
  },
  async getProblem(id) {
    await sleep(120);
    const p = load().problems.find((x) => x.id === id);
    if (!p) throw new ApiError(404, 'Задача не найдена');
    return p as ProblemDto;
  },
  async hint(id, level) {
    await sleep(1100);
    const p = load().problems.find((x) => x.id === id);
    if (!p) throw new ApiError(404, 'Задача не найдена');
    return tutor(p.latex, level);
  },
  async errorsByTopic() {
    await sleep(200);
    const db = load();
    const by = new Map<string, TopicErrorsDto>();
    for (const ans of db.answers) {
      const q = db.questions.find((x) => x.id === ans.question_id);
      const t = q && db.tests.find((x) => x.id === q.test_id);
      if (!t) continue;
      const key = t.topic ?? 'other';
      const row = by.get(key) ?? { topic: key, total: 0, errors: 0 };
      row.total += 1;
      if (!ans.is_correct) row.errors += 1;
      by.set(key, row);
    }
    return [...by.values()];
  },
};

/** Создаёт демо-базу (и историю) при первом входе в демо-режим. */
export function ensureMockSeed() {
  if (!store.get()) load();
  else if (!useApp.getState().demoSeeded) {
    // База есть, а клиентская история сброшена — пересоздадим всё целиком.
    resetMockDb();
    load();
  }
}
