import { BookOpen, CalendarDays, Clock, X } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Badge, Bar } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { COURSES } from '../content/courses';
import { DISCIPLINES, disciplineById } from '../content/disciplines';
import { useErrorsByTopic } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { plural } from '../lib/format';
import { courseState, errorRate } from '../lib/stats';
import { useApp } from '../store/app';

const TABS = [
  { id: 'all', title: 'Все' },
  { id: 'recommended', title: 'Рекомендуемые' },
  { id: 'in_progress', title: 'В процессе' },
  { id: 'completed', title: 'Пройденные' },
] as const;

export function Courses() {
  usePageTitle('Курсы');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'all';
  const disc = disciplineById(params.get('discipline'));
  const progress = useApp((s) => s.courses);
  const startCourse = useApp((s) => s.startCourse);
  const errors = useErrorsByTopic();
  const navigate = useNavigate();

  const items = useMemo(() => {
    const rate = (topic: string) => {
      const r = errors.data?.find((x) => x.topic === topic);
      return r ? errorRate(r) : 0;
    };
    return COURSES.map((c) => ({ c, st: courseState(c, progress[c.id]), rate: rate(c.topic) }))
      .filter(({ c }) => !disc || c.discipline === disc.id)
      .filter(({ st, rate }) => {
        if (tab === 'in_progress') return st.status === 'in_progress';
        if (tab === 'completed') return st.status === 'completed';
        if (tab === 'recommended') return st.status !== 'completed' && rate >= 25;
        return true;
      })
      .sort((a, b) => (tab === 'recommended' ? b.rate - a.rate : 0));
  }, [progress, errors.data, tab, disc]);

  const counts = useMemo(() => {
    const st = COURSES.filter((c) => !disc || c.discipline === disc.id).map((c) => courseState(c, progress[c.id]).status);
    return { in_progress: st.filter((s) => s === 'in_progress').length, completed: st.filter((s) => s === 'completed').length };
  }, [progress, disc]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null || value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Курсы</h1>
          <p>Короткие уроки с формулами и практикой с ИИ-репетитором. Прогресс сохраняется автоматически.</p>
        </div>
      </div>

      <div className="row wrap between">
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab${tab === t.id ? ' active' : ''}`} onClick={() => setParam('tab', t.id)}>
              {t.title}
              {t.id === 'in_progress' && <span className="tab-count">{counts.in_progress}</span>}
              {t.id === 'completed' && <span className="tab-count">{counts.completed}</span>}
            </button>
          ))}
        </div>
        <div className="row wrap" style={{ gap: 6 }}>
          {DISCIPLINES.map((d) => (
            <button key={d.id} className={`chip${disc?.id === d.id ? ' chip-active' : ''}`} onClick={() => setParam('discipline', disc?.id === d.id ? null : d.id)}>
              {d.title}
              {disc?.id === d.id && <X />}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BookOpen}
            title={tab === 'completed' ? 'Пока нет пройденных курсов' : tab === 'in_progress' ? 'Нет начатых курсов' : 'Нет рекомендаций'}
            text={tab === 'recommended' ? 'Рекомендации появятся, когда в анализе ошибок будут темы с долей ошибок от 25%.' : 'Откройте любой курс из списка — прогресс начнёт считаться с первого урока.'}
            action={
              <button className="btn btn-primary btn-sm" onClick={() => setParam('tab', 'all')}>
                Показать все курсы
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-2 course-grid">
          {items.map(({ c, st, rate }) => {
            const Icon = c.icon;
            const minutes = c.lessons.reduce((n, l) => n + l.minutes, 0);
            return (
              <article key={c.id} className="card course-card">
                <Link to={`/courses/${c.id}`} className="course-card-top">
                  <span className={`tile tone-${c.tone}`}>
                    <Icon />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <h2>{c.title}</h2>
                    <p className="muted">{c.description}</p>
                  </div>
                </Link>
                <div className="row wrap" style={{ gap: 8 }}>
                  <span className="chip">
                    <CalendarDays /> {c.lessons.length} {plural(c.lessons.length, 'урок', 'урока', 'уроков')}
                  </span>
                  <span className="chip">
                    <Clock /> ~{minutes} мин
                  </span>
                  <span className="chip">{c.level}</span>
                  {rate >= 25 && st.status !== 'completed' && <Badge tone={rate >= 50 ? 'red' : 'orange'}>Ошибок в теме: {rate}%</Badge>}
                  {st.status === 'completed' && <Badge tone="green">Пройден</Badge>}
                </div>
                <div className="row">
                  <Bar value={st.pct} label={`Пройдено ${st.pct}%`} />
                  <span className="num small muted" style={{ minWidth: 70, textAlign: 'right' }}>
                    {st.done} из {st.total}
                  </span>
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      startCourse(c.id);
                      navigate(`/courses/${c.id}/${st.next.id}`);
                    }}
                  >
                    {st.status === 'not_started' ? 'Начать обучение' : st.status === 'completed' ? 'Повторить' : `Продолжить: урок ${c.lessons.indexOf(st.next) + 1}`}
                  </button>
                  <Link to={`/courses/${c.id}`} className="btn btn-ghost">
                    Программа курса
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
