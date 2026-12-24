import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AttemptStatus, HintDto, QuestionDto } from '../api/types';

export type ApiMode = 'live' | 'mock';
export type Theme = 'light' | 'dark' | 'system';
export type AnnulReason = 'tab_closed' | 'tab_switch' | 'left_page' | 'connection';

export interface AttemptRecord {
  attemptId: string;
  testId: string;
  title: string;
  topic: string | null;
  strict: boolean;
  startedAt: number;
  timeLimitS: number;
  maxScore: number;
  questions: QuestionDto[];
  answers: Record<string, string>;
  status: AttemptStatus;
  score: number | null;
  finishedAt?: number;
  annulReason?: AnnulReason;
  warnings: number;
  mode: ApiMode;
}

export interface ProblemRecord {
  id: string;
  latex: string;
  topic: string;
  createdAt: number;
  source: 'canvas' | 'text' | 'photo';
  hints: HintDto[];
  mode: ApiMode;
}

export interface CourseProgress {
  startedAt: number;
  completed: string[];
  lastLesson?: string;
  completedAt?: number;
}

export interface AppNotification {
  id: string;
  kind: 'success' | 'danger' | 'info' | 'warning';
  title: string;
  text?: string;
  to?: string;
  createdAt: number;
  read: boolean;
}

export interface Settings {
  firstName: string;
  lastName: string;
  apiMode: ApiMode;
  apiBase: string;
  token: string;
  theme: Theme;
  passThreshold: number;
}

interface AppState {
  settings: Settings;
  sidebarCollapsed: boolean;
  attempts: AttemptRecord[];
  problems: ProblemRecord[];
  courses: Record<string, CourseProgress>;
  notifications: AppNotification[];
  demoSeeded: boolean;

  updateSettings(patch: Partial<Settings>): void;
  toggleSidebar(): void;

  addAttempt(rec: AttemptRecord): void;
  updateAttempt(id: string, patch: Partial<AttemptRecord>): void;
  removeAttempt(id: string): void;

  addProblem(rec: ProblemRecord): void;
  addHint(problemId: string, hint: HintDto): void;
  removeProblem(id: string): void;

  startCourse(courseId: string): void;
  completeLesson(courseId: string, lessonId: string, totalLessons: number): boolean;
  uncompleteLesson(courseId: string, lessonId: string): void;
  setLastLesson(courseId: string, lessonId: string): void;
  resetCourse(courseId: string): void;

  notify(n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>): void;
  markRead(id?: string): void;
  clearNotifications(): void;

  importDemo(data: { attempts: AttemptRecord[]; problems: ProblemRecord[]; courses: Record<string, CourseProgress> }): void;
  resetLocalData(): void;
}

const env = import.meta.env;

export const defaultSettings: Settings = {
  firstName: env.VITE_API_MODE === 'mock' ? 'Алишер' : 'Гость',
  lastName: '',
  apiMode: env.VITE_API_MODE === 'mock' ? 'mock' : 'live',
  apiBase: env.VITE_API_URL || '/api',
  token: '',
  theme: 'light',
  passThreshold: 60,
};

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

const welcome = (): AppNotification => ({
  id: uid(),
  kind: 'info',
  title: 'Добро пожаловать в EduFix!',
  text: 'Нарисуйте задачу в ИИ-ассистенте или пройдите тест, чтобы увидеть анализ ошибок.',
  to: '/assistant',
  createdAt: Date.now(),
  read: false,
});

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      settings: defaultSettings,
      sidebarCollapsed: false,
      attempts: [],
      problems: [],
      courses: {},
      notifications: [welcome()],
      demoSeeded: false,

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

      addAttempt: (rec) => set((s) => ({ attempts: [rec, ...s.attempts.filter((a) => a.attemptId !== rec.attemptId)] })),
      updateAttempt: (id, patch) =>
        set((s) => ({ attempts: s.attempts.map((a) => (a.attemptId === id ? { ...a, ...patch } : a)) })),
      removeAttempt: (id) => set((s) => ({ attempts: s.attempts.filter((a) => a.attemptId !== id) })),

      addProblem: (rec) => set((s) => ({ problems: [rec, ...s.problems.filter((p) => p.id !== rec.id)].slice(0, 100) })),
      addHint: (problemId, hint) =>
        set((s) => ({
          problems: s.problems.map((p) => (p.id === problemId ? { ...p, hints: [...p.hints, hint] } : p)),
        })),
      removeProblem: (id) => set((s) => ({ problems: s.problems.filter((p) => p.id !== id) })),

      startCourse: (courseId) =>
        set((s) =>
          s.courses[courseId] ? s : { courses: { ...s.courses, [courseId]: { startedAt: Date.now(), completed: [] } } },
        ),
      completeLesson: (courseId, lessonId, total) => {
        const cur = get().courses[courseId] ?? { startedAt: Date.now(), completed: [] };
        if (cur.completed.includes(lessonId)) return false;
        const completed = [...cur.completed, lessonId];
        const finished = completed.length >= total;
        set((s) => ({
          courses: {
            ...s.courses,
            [courseId]: { ...cur, completed, lastLesson: lessonId, completedAt: finished ? Date.now() : cur.completedAt },
          },
        }));
        return finished;
      },
      uncompleteLesson: (courseId, lessonId) =>
        set((s) => {
          const cur = s.courses[courseId];
          if (!cur) return s;
          return {
            courses: {
              ...s.courses,
              [courseId]: { ...cur, completed: cur.completed.filter((l) => l !== lessonId), completedAt: undefined },
            },
          };
        }),
      setLastLesson: (courseId, lessonId) =>
        set((s) => {
          const cur = s.courses[courseId] ?? { startedAt: Date.now(), completed: [] };
          return { courses: { ...s.courses, [courseId]: { ...cur, lastLesson: lessonId } } };
        }),
      resetCourse: (courseId) =>
        set((s) => {
          const next = { ...s.courses };
          delete next[courseId];
          return { courses: next };
        }),

      notify: (n) =>
        set((s) => ({
          notifications: [{ ...n, id: uid(), createdAt: Date.now(), read: false }, ...s.notifications].slice(0, 30),
        })),
      markRead: (id) =>
        set((s) => ({ notifications: s.notifications.map((n) => (id === undefined || n.id === id ? { ...n, read: true } : n)) })),
      clearNotifications: () => set({ notifications: [] }),

      importDemo: (data) =>
        set((s) => ({
          demoSeeded: true,
          attempts: [...s.attempts.filter((a) => a.mode !== 'mock'), ...data.attempts],
          problems: [...s.problems.filter((p) => p.mode !== 'mock'), ...data.problems],
          courses: Object.keys(s.courses).length ? s.courses : data.courses,
        })),
      resetLocalData: () =>
        set((s) => ({
          attempts: [],
          problems: [],
          courses: {},
          notifications: [welcome()],
          demoSeeded: false,
          settings: { ...s.settings },
        })),
    }),
    {
      name: 'edufix-app',
      version: 1,
      partialize: (s) => ({
        settings: s.settings,
        sidebarCollapsed: s.sidebarCollapsed,
        attempts: s.attempts,
        problems: s.problems,
        courses: s.courses,
        notifications: s.notifications,
        demoSeeded: s.demoSeeded,
      }),
    },
  ),
);

/** Попытки и задачи хранятся с пометкой режима, чтобы демо-данные не смешивались с серверными. */
export const useMode = () => useApp((s) => s.settings.apiMode);

export function useModeAttempts() {
  const mode = useMode();
  const attempts = useApp((s) => s.attempts);
  return attempts.filter((a) => a.mode === mode);
}

export function useModeProblems() {
  const mode = useMode();
  const problems = useApp((s) => s.problems);
  return problems.filter((p) => p.mode === mode);
}

export function initials(first: string, last: string) {
  const a = first.trim()[0] ?? '';
  const b = last.trim()[0] ?? '';
  return (a + b).toUpperCase() || 'EF';
}
