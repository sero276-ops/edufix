import type { TopicErrorsDto } from '../api/types';
import { COURSES, type Course } from '../content/courses';
import type { AttemptRecord, CourseProgress } from '../store/app';
import type { Tone } from './topics';

export type Outcome = 'passed' | 'failed' | 'annulled' | 'expired' | 'in_progress';

export function attemptPct(a: Pick<AttemptRecord, 'score' | 'maxScore'>) {
  if (!a.maxScore || a.score === null || a.score === undefined) return 0;
  return Math.round((a.score / a.maxScore) * 100);
}

export function outcome(a: AttemptRecord, threshold: number): Outcome {
  switch (a.status) {
    case 'SUBMITTED':
      return attemptPct(a) >= threshold ? 'passed' : 'failed';
    case 'ANNULLED':
      return 'annulled';
    case 'EXPIRED':
      return 'expired';
    default:
      return 'in_progress';
  }
}

export const OUTCOME_META: Record<Outcome, { label: string; tone: Tone }> = {
  passed: { label: 'Сдан', tone: 'green' },
  failed: { label: 'Не сдан', tone: 'red' },
  annulled: { label: 'Аннулирован', tone: 'red' },
  expired: { label: 'Время вышло', tone: 'orange' },
  in_progress: { label: 'Идёт', tone: 'blue' },
};

export const isFinished = (a: AttemptRecord) => a.status !== 'IN_PROGRESS';

export function sortedAttempts(attempts: AttemptRecord[]) {
  return [...attempts].sort((a, b) => b.startedAt - a.startedAt);
}

/** Последняя завершённая попытка по каждому тесту. */
export function latestByTest(attempts: AttemptRecord[]) {
  const map = new Map<string, AttemptRecord>();
  for (const a of sortedAttempts(attempts)) {
    if (isFinished(a) && !map.has(a.testId)) map.set(a.testId, a);
  }
  return map;
}

export function courseState(course: Course, progress: CourseProgress | undefined) {
  const total = course.lessons.length;
  const done = progress ? progress.completed.filter((id) => course.lessons.some((l) => l.id === id)).length : 0;
  const pct = Math.round((done / total) * 100);
  const status: 'not_started' | 'in_progress' | 'completed' = !progress ? 'not_started' : done >= total ? 'completed' : 'in_progress';
  const next = course.lessons.find((l) => !progress?.completed.includes(l.id)) ?? course.lessons[0];
  return { total, done, pct, status, next };
}

export function learningSummary(courses: Record<string, CourseProgress>) {
  const states = COURSES.map((c) => courseState(c, courses[c.id]));
  return {
    inProgress: states.filter((s) => s.status === 'in_progress').length,
    completed: states.filter((s) => s.status === 'completed').length,
    avgPct: Math.round(states.reduce((n, s) => n + s.pct, 0) / states.length),
    lessonsDone: states.reduce((n, s) => n + s.done, 0),
  };
}

export function errorRate(row: TopicErrorsDto) {
  return row.total ? Math.round((row.errors / row.total) * 100) : 0;
}

export function overallCorrect(rows: TopicErrorsDto[]) {
  const total = rows.reduce((n, r) => n + r.total, 0);
  const errors = rows.reduce((n, r) => n + r.errors, 0);
  return { total, errors, correctPct: total ? Math.round(((total - errors) / total) * 100) : 0 };
}

/** Статус по доле ошибок — всегда показывается вместе с подписью и числом. */
export function severity(rate: number): { tone: 'red' | 'orange' | 'green'; label: string } {
  if (rate >= 50) return { tone: 'red', label: 'Пробел' };
  if (rate >= 25) return { tone: 'orange', label: 'Нужно повторить' };
  return { tone: 'green', label: 'Хорошо' };
}
