import { useApp } from '../store/app';
import { liveApi } from './live';
import { ensureMockSeed, mockApi } from './mock';
import type { Api } from './types';

/** Выбор реализации на момент вызова: переключатель в настройках действует сразу. */
export function api(): Api {
  if (useApp.getState().settings.apiMode === 'mock') {
    ensureMockSeed();
    return mockApi;
  }
  return liveApi;
}

export * from './types';
export { ApiError, describeError, isApiError } from './errors';
