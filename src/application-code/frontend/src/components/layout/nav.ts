import { BookOpen, ChartColumn, ChartNoAxesColumn, ClipboardList, Database, House, MessageSquare, Settings, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  keywords?: string;
}

export const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Главная', icon: House, keywords: 'дашборд кабинет главная' },
  { to: '/disciplines', label: 'Мои дисциплины', icon: Database, keywords: 'алгебра анализ предметы' },
  { to: '/analysis', label: 'Анализ ошибок', icon: ChartColumn, keywords: 'ошибки пробелы темы' },
  { to: '/courses', label: 'Курсы', icon: BookOpen, keywords: 'уроки обучение' },
  { to: '/assistant', label: 'ИИ-ассистент', icon: MessageSquare, keywords: 'репетитор подсказка нарисовать канвас draw solve решить задачу' },
  { to: '/tests', label: 'Тесты', icon: ClipboardList, keywords: 'экзамен контрольная прокторинг' },
  { to: '/progress', label: 'Прогресс', icon: ChartNoAxesColumn, keywords: 'результаты статистика история' },
  { to: '/settings', label: 'Настройки', icon: Settings, keywords: 'профиль тема сервер' },
];
