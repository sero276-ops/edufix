import { Sigma, TrendingUp, type LucideIcon } from 'lucide-react';
import type { Tone } from '../lib/topics';

export interface Discipline {
  id: string;
  title: string;
  description: string;
  topics: string[];
  icon: LucideIcon;
  tone: Tone;
}

export const DISCIPLINES: Discipline[] = [
  {
    id: 'algebra',
    title: 'Алгебра',
    description: 'Уравнения первой и второй степени: от переноса слагаемых до дискриминанта и Виета.',
    topics: ['linear_equations', 'quadratic_equations'],
    icon: Sigma,
    tone: 'violet',
  },
  {
    id: 'calculus',
    title: 'Математический анализ',
    description: 'Производные и интегралы: правила, таблицы, касательная и формула Ньютона–Лейбница.',
    topics: ['derivatives', 'integrals'],
    icon: TrendingUp,
    tone: 'teal',
  },
];

export const disciplineById = (id: string | null | undefined) => DISCIPLINES.find((d) => d.id === id);
export const disciplineOfTopic = (topic: string | null | undefined) => DISCIPLINES.find((d) => topic && d.topics.includes(topic));
