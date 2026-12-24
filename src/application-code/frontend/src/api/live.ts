import { useApp } from '../store/app';
import { ApiError } from './errors';
import { guestId } from './guest';
import type { Api, AttemptDto, HintDto, ProblemDto, StartAttemptDto, TestDto, TopicErrorsDto } from './types';

function base() {
  return useApp.getState().settings.apiBase.replace(/\/+$/, '');
}

/** Кто делает запрос: JWT от Cognito, если он есть, иначе идентификатор гостя. */
function authHeader(): Record<string, string> {
  const token = useApp.getState().settings.token.trim();
  return token ? { Authorization: `Bearer ${token}` } : { 'X-Guest-Id': guestId() };
}

async function request<T>(path: string, init: { method?: string; json?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...authHeader() };
  if (init.json !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(base() + path, {
      method: init.method ?? 'GET',
      headers,
      body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
      signal: init.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Сервер недоступен', path);
  }
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!res.ok) {
    const b = body as { message?: string; detail?: string; error?: string } | null;
    const msg = (b && typeof b === 'object' && (b.message || b.detail || b.error)) || res.statusText;
    throw new ApiError(res.status, String(msg), path);
  }
  // Vite dev-прокси без бэкенда отвечает index.html — это тоже «сервер недоступен».
  if (typeof body === 'string') throw new ApiError(0, 'Сервер вернул не JSON', path);
  return body as T;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

const normAttempt = (a: AttemptDto): AttemptDto => ({ ...a, score: num(a.score) });

export const liveApi: Api = {
  ping: () => request('/ping'),
  listTests: () => request<TestDto[]>('/tests'),
  startTest: (id) => request<StartAttemptDto>(`/tests/${id}/start`, { method: 'POST' }),
  heartbeat: (id) => request<AttemptDto>(`/attempts/${id}/heartbeat`, { method: 'POST' }).then(normAttempt),
  annul: (id) => request<AttemptDto>(`/attempts/${id}/annul`, { method: 'POST' }).then(normAttempt),
  annulOnUnload(id) {
    // keepalive: запрос доживёт до сервера, даже если вкладку уже закрыли.
    // sendBeacon не подходит: он не умеет заголовки, а без них сервер не узнает ученика.
    fetch(`${base()}/attempts/${id}/annul`, { method: 'POST', keepalive: true, headers: authHeader() }).catch(() => {});
  },
  getAttempt: (id) => request<AttemptDto>(`/attempts/${id}`).then(normAttempt),
  submit: (id, answers) => request<AttemptDto>(`/attempts/${id}/submit`, { method: 'POST', json: { answers } }).then(normAttempt),
  recognize: (imageBase64, mimeType) => request<ProblemDto>('/problems/recognize', { method: 'POST', json: { imageBase64, mimeType } }),
  createProblem: (latex, topic) => request<ProblemDto>('/problems', { method: 'POST', json: { latex, topic } }),
  getProblem: (id) => request<ProblemDto>(`/problems/${id}`),
  hint: (id, level) => request<HintDto>(`/problems/${id}/hints?level=${level}`, { method: 'POST' }),
  errorsByTopic: () =>
    request<TopicErrorsDto[]>('/progress/errors-by-topic').then((rows) =>
      rows.map((r) => ({ topic: r.topic ?? 'other', total: Number(r.total) || 0, errors: Number(r.errors) || 0 })),
    ),
};

/** Проверка произвольного адреса/токена до сохранения настроек. */
export async function pingAt(apiBase: string, token: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${apiBase.replace(/\/+$/, '')}/ping`, { headers: token.trim() ? { Authorization: `Bearer ${token.trim()}` } : {} });
  } catch {
    throw new ApiError(0, 'Сервер недоступен');
  }
  if (!res.ok) throw new ApiError(res.status, res.statusText);
  const text = await res.text();
  try {
    if (JSON.parse(text)?.status !== 'ok') throw new Error();
  } catch {
    throw new ApiError(0, 'По этому адресу отвечает не EduFix API');
  }
}
