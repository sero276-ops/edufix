export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public path?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type ErrorContext = 'ai' | 'recognize' | 'submit' | 'attempt' | 'problem' | 'default';

/** Служебные тексты Spring и API Gateway: ученику они ничего не объясняют. */
const GENERIC = new Set(['', 'Bad Request', 'Not Found', 'Conflict', 'Bad Gateway', 'Service Unavailable', 'Too Many Requests', 'Internal Server Error', 'Gateway Timeout']);

/** Если сервер прислал понятный текст, показываем его, иначе подбираем сообщение по статусу. */
export function describeError(err: unknown, ctx: ErrorContext = 'default'): string {
  if (!(err instanceof ApiError)) {
    return err instanceof Error ? err.message : 'Что-то пошло не так';
  }
  const { status } = err;
  const fromServer = GENERIC.has(err.message) ? '' : err.message;
  const ai = ctx === 'ai' || ctx === 'recognize';
  if (status === 0) return 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.';
  if (status === 429) return fromServer || 'Слишком много запросов подряд. Подождите минуту и попробуйте снова.';
  if (ai && (status === 502 || status === 503 || status === 504)) {
    return fromServer || 'ИИ сейчас не отвечает. Попробуйте через минуту или включите демо-режим в настройках.';
  }
  if (status === 422 && ctx === 'recognize') return 'Не удалось распознать задачу. Попробуйте нарисовать крупнее и разборчивее.';
  if (status === 409 && ctx === 'submit') return 'Попытка уже завершена — отправить ответы нельзя.';
  if (status === 404 && ctx === 'attempt') return 'Попытка не найдена на сервере.';
  if (status === 404 && ctx === 'problem') return 'Задача не найдена на сервере.';
  if (status === 400) return fromServer || 'Сервер отклонил запрос: проверьте введённые данные.';
  if (status === 401 || status === 403) return 'Нет доступа: войдите заново или проверьте токен в настройках.';
  if (status >= 500) return 'Ошибка на сервере. Попробуйте ещё раз.';
  return fromServer || `Ошибка ${status}`;
}

export function isApiError(err: unknown, status?: number): err is ApiError {
  return err instanceof ApiError && (status === undefined || err.status === status);
}
