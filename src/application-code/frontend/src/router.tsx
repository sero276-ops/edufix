import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { createBrowserRouter, createHashRouter, Navigate, type RouteObject } from 'react-router';
import { AppLayout } from './components/layout/AppLayout';
import { Dashboard } from './pages/Dashboard';
import { ErrorPage, NotFound } from './pages/NotFound';

// Остальные страницы грузятся по требованию — главная открывается быстрее.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));

const Disciplines = page(() => import('./pages/Disciplines'), 'Disciplines');
const Analysis = page(() => import('./pages/Analysis'), 'Analysis');
const Courses = page(() => import('./pages/Courses'), 'Courses');
const CourseDetail = page(() => import('./pages/CourseDetail'), 'CourseDetail');
const Lesson = page(() => import('./pages/Lesson'), 'Lesson');
const Assistant = page(() => import('./pages/assistant/Assistant'), 'Assistant');
const Tests = page(() => import('./pages/tests/Tests'), 'Tests');
const TestRoom = page(() => import('./pages/tests/TestRoom'), 'TestRoom');
const Progress = page(() => import('./pages/Progress'), 'Progress');
const Settings = page(() => import('./pages/Settings'), 'Settings');

const Fallback = () => (
  <div className="page">
    <div className="skeleton" style={{ height: 34, width: 280 }} />
    <div className="skeleton" style={{ height: 220 }} />
  </div>
);

const el = (C: LazyExoticComponent<ComponentType>) => (
  <Suspense fallback={<Fallback />}>
    <C />
  </Suspense>
);

const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'disciplines', element: el(Disciplines) },
      { path: 'analysis', element: el(Analysis) },
      { path: 'courses', element: el(Courses) },
      { path: 'courses/:courseId', element: el(CourseDetail) },
      { path: 'courses/:courseId/:lessonId', element: el(Lesson) },
      { path: 'assistant', element: el(Assistant) },
      { path: 'tests', element: el(Tests) },
      { path: 'tests/attempt/:attemptId', element: el(TestRoom) },
      { path: 'progress', element: el(Progress) },
      { path: 'settings', element: el(Settings) },
      { path: '*', element: <NotFound /> },
    ],
  },
];

// Демо-сборка открывается как статический файл — там нужен hash-роутер.
export const router = import.meta.env.VITE_ROUTER === 'hash' ? createHashRouter(routes) : createBrowserRouter(routes);
