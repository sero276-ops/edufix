import { Equal, Shapes, SquareFunction, Superscript, TrendingUp, type LucideIcon } from 'lucide-react';

export type Tone = 'red' | 'green' | 'orange' | 'blue' | 'violet' | 'teal' | 'gray' | 'primary';

export interface TopicMeta {
  id: string;
  label: string;
  short: string;
  icon: LucideIcon;
  tone: Tone;
  discipline: string;
  /** Пример задачи по теме — для кнопок «Разобрать с ИИ». */
  sample: string;
}

export const TOPICS: Record<string, TopicMeta> = {
  linear_equations: {
    id: 'linear_equations',
    label: 'Линейные уравнения',
    short: 'Линейные',
    icon: Equal,
    tone: 'violet',
    discipline: 'algebra',
    sample: '3(x - 2) = 2x + 1',
  },
  quadratic_equations: {
    id: 'quadratic_equations',
    label: 'Квадратные уравнения',
    short: 'Квадратные',
    icon: Superscript,
    tone: 'blue',
    discipline: 'algebra',
    sample: 'x^2 - 5x + 6 = 0',
  },
  derivatives: {
    id: 'derivatives',
    label: 'Производные',
    short: 'Производные',
    icon: TrendingUp,
    tone: 'teal',
    discipline: 'calculus',
    sample: 'f(x) = (3x^2 + 1)^5,\\; f\'(x) = ?',
  },
  integrals: {
    id: 'integrals',
    label: 'Интегралы',
    short: 'Интегралы',
    icon: SquareFunction,
    tone: 'orange',
    discipline: 'calculus',
    sample: '\\int_1^3 x^2\\,dx',
  },
  other: {
    id: 'other',
    label: 'Другое',
    short: 'Другое',
    icon: Shapes,
    tone: 'gray',
    discipline: 'other',
    sample: '',
  },
};

export const TOPIC_IDS = ['linear_equations', 'quadratic_equations', 'derivatives', 'integrals'] as const;

export function topicMeta(topic: string | null | undefined): TopicMeta {
  if (topic && TOPICS[topic]) return TOPICS[topic];
  return { ...TOPICS.other, id: topic ?? 'other', label: topic ? humanize(topic) : 'Другое' };
}

function humanize(s: string) {
  const t = s.replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Грубое определение темы по тексту задачи, если пользователь её не выбрал. */
export function guessTopic(text: string): string {
  const t = text.toLowerCase();
  if (/\\int|∫|интеграл|первообразн/.test(t)) return 'integrals';
  if (/производн|\bf'|f'\(|d\/dx|\\frac\{d|\\prime|касательн/.test(t)) return 'derivatives';
  if (/x\^2|x²|\^\{2\}|квадратн|дискриминант/.test(t)) return 'quadratic_equations';
  if (/[a-zа-я]\s*[=+\-]|=/.test(t) && /x|y/.test(t)) return 'linear_equations';
  return 'other';
}
