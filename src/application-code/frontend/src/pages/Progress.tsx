import { BookOpen, ChartNoAxesColumn, CircleCheck, ClipboardList, Lightbulb, PenLine, Target, Trophy } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Bar } from '../components/ui/Badge';
import { ScoreChart } from '../components/ui/Charts';
import { EmptyState } from '../components/ui/EmptyState';
import { COURSES } from '../content/courses';
import { useErrorsByTopic } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { fmtDate, fmtShortDate } from '../lib/format';
import { attemptPct, courseState, errorRate, learningSummary, outcome } from '../lib/stats';
import { TOPIC_IDS, topicMeta } from '../lib/topics';
import { useApp, useModeAttempts, useModeProblems } from '../store/app';
import { AttemptsTable } from './tests/Tests';

const FILTERS = [
  { id: 'all', title: 'Все' },
  { id: 'passed', title: 'Сданы' },
  { id: 'failed', title: 'Не сданы' },
  { id: 'annulled', title: 'Аннулированы' },
];

export function Progress() {
  usePageTitle('Прогресс');
  const [params, setParams] = useSearchParams();
  const filter = params.get('filter') ?? 'all';
  const attempts = useModeAttempts();
  const problems = useModeProblems();
  const courses = useApp((s) => s.courses);
  const threshold = useApp((s) => s.settings.passThreshold);
  const errors = useErrorsByTopic();
  const navigate = useNavigate();

  const submitted = useMemo(() => attempts.filter((a) => a.status === 'SUBMITTED').sort((a, b) => a.startedAt - b.startedAt), [attempts]);
  const avg = submitted.length ? Math.round(submitted.reduce((n, a) => n + attemptPct(a), 0) / submitted.length) : 0;
  const best = submitted.length ? Math.max(...submitted.map(attemptPct)) : 0;
  const passed = submitted.filter((a) => outcome(a, threshold) === 'passed').length;
  const hints = problems.flatMap((p) => p.hints);
  const hintsBy = [1, 2, 3].map((l) => hints.filter((h) => h.level === l).length);
  const learning = learningSummary(courses);

  const setFilter = (id: string) => {
    const next = new URLSearchParams(params);
    if (id === 'all') next.delete('filter');
    else next.set('filter', id);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Прогресс</h1>
          <p>Результаты тестов, решённые задачи и пройденные уроки — в одном месте.</p>
        </div>
      </div>

      <div className="grid grid-4">
        <Tile icon={ClipboardList} tone="blue" label="Тестов сдано" value={`${passed} из ${submitted.length}`} />
        <Tile icon={Target} tone="violet" label="Средний балл" value={submitted.length ? `${avg}/100` : '—'} />
        <Tile icon={Trophy} tone="green" label="Лучший результат" value={submitted.length ? `${best}/100` : '—'} />
        <Tile icon={PenLine} tone="orange" label="Задач с репетитором" value={problems.length} />
      </div>

      <div className="progress-grid">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">
              <ChartNoAxesColumn /> Результаты тестов
            </h2>
            <span className="muted small">{submitted.length} попыток с оценкой</span>
          </div>
          {submitted.length === 0 ? (
            <EmptyState icon={ChartNoAxesColumn} title="Нет оценённых попыток" text="График появится после первого отправленного теста." action={<button className="btn btn-primary btn-sm" onClick={() => navigate('/tests')}>К тестам</button>} />
          ) : (
            <ScoreChart
              threshold={threshold}
              points={submitted.slice(-16).map((a) => ({
                key: a.attemptId,
                label: fmtShortDate(a.startedAt),
                value: attemptPct(a),
                sub: `${a.title}, ${fmtDate(a.startedAt)}`,
                onClick: () => navigate(`/tests/attempt/${a.attemptId}`),
              }))}
            />
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">
              <Lightbulb /> Подсказки репетитора
            </h2>
            <Link to="/assistant" className="card-link">
              Открыть
            </Link>
          </div>
          <div className="stack">
            {['Подсказки', 'Следующие шаги', 'Полные решения'].map((label, i) => (
              <div key={label} className="row between">
                <span>{label}</span>
                <strong className="num">{hintsBy[i]}</strong>
              </div>
            ))}
            <p className="muted small">
              {hintsBy[2] > hintsBy[0]
                ? 'Полных решений больше, чем подсказок. Попробуйте чаще начинать с подсказки — так материал запоминается лучше.'
                : 'Хороший баланс: вы чаще просите подсказку, чем готовое решение.'}
            </p>
          </div>
        </section>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">
              <CircleCheck /> Верные ответы по темам
            </h2>
            <Link to="/analysis" className="card-link">
              Анализ ошибок
            </Link>
          </div>
          <div className="stack">
            {TOPIC_IDS.map((t) => {
              const row = errors.data?.find((r) => r.topic === t);
              const correct = row ? 100 - errorRate(row) : null;
              return (
                <div key={t} className="topic-progress">
                  <span>{topicMeta(t).label}</span>
                  {correct === null ? (
                    <span className="muted small">нет ответов</span>
                  ) : (
                    <>
                      <Bar value={correct} tone="blue" label={`Верно ${correct}%`} />
                      <span className="num small" style={{ width: 40, textAlign: 'right' }}>
                        {correct}%
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2 className="card-title">
              <BookOpen /> Курсы
            </h2>
            <span className="muted small">
              уроков пройдено: {learning.lessonsDone}
            </span>
          </div>
          <div className="stack">
            {COURSES.map((c) => {
              const st = courseState(c, courses[c.id]);
              return (
                <Link key={c.id} to={`/courses/${c.id}`} className="topic-progress link-row">
                  <span>{c.title}</span>
                  <Bar value={st.pct} label={`Пройдено ${st.pct}%`} tone={st.status === 'completed' ? 'green' : undefined} />
                  <span className="num small" style={{ width: 40, textAlign: 'right' }}>
                    {st.pct}%
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>

      <div id="results" className="row wrap between" style={{ scrollMarginTop: 90 }}>
        <h2 style={{ fontSize: 18 }}>Все результаты</h2>
        <div className="tabs" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} className={`tab${filter === f.id ? ' active' : ''}`} onClick={() => setFilter(f.id)}>
              {f.title}
            </button>
          ))}
        </div>
      </div>
      <AttemptsTable filter={filter} />
    </div>
  );
}

function Tile({ icon: Icon, tone, label, value }: { icon: typeof Target; tone: string; label: string; value: string | number }) {
  return (
    <div className="card stat static">
      <span className={`tile tone-${tone}`}>
        <Icon />
      </span>
      <span className="stat-body">
        <span className="stat-label">{label}</span>
        <span className="stat-value num">{value}</span>
      </span>
    </div>
  );
}
