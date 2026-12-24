import { BookOpen, ChartColumn, ClipboardList, ListChecks, RefreshCw, Sparkles, Target, Trophy } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { describeError } from '../api';
import { Badge } from '../components/ui/Badge';
import { BarList, Donut } from '../components/ui/Charts';
import { EmptyState } from '../components/ui/EmptyState';
import { courseByTopic } from '../content/courses';
import { DISCIPLINES } from '../content/disciplines';
import { useErrorsByTopic, useTests } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { useStartProblem } from '../hooks/useProblems';
import { courseState, errorRate, overallCorrect, severity } from '../lib/stats';
import { topicMeta } from '../lib/topics';
import { useApp } from '../store/app';

export function Analysis() {
  usePageTitle('Анализ ошибок');
  const [params, setParams] = useSearchParams();
  const disc = params.get('discipline') ?? 'all';
  const focus = params.get('topic');
  const errors = useErrorsByTopic();
  const tests = useTests();
  const courses = useApp((s) => s.courses);
  const startCourse = useApp((s) => s.startCourse);
  const start = useStartProblem();
  const navigate = useNavigate();

  const rows = useMemo(() => {
    const d = DISCIPLINES.find((x) => x.id === disc);
    const all = errors.data ?? [];
    return (d ? all.filter((r) => d.topics.includes(r.topic)) : all).slice().sort((a, b) => errorRate(b) - errorRate(a));
  }, [errors.data, disc]);
  const overall = overallCorrect(rows);
  const weakest = rows[0];
  const strongest = rows.length > 1 ? rows[rows.length - 1] : undefined;
  const plan = rows.filter((r) => errorRate(r) >= 25);

  useEffect(() => {
    if (focus && rows.length) {
      const t = setTimeout(() => document.getElementById(`topic-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      return () => clearTimeout(t);
    }
  }, [focus, rows.length]);

  const setDisc = (id: string) => {
    const next = new URLSearchParams(params);
    if (id === 'all') next.delete('discipline');
    else next.set('discipline', id);
    next.delete('topic');
    setParams(next, { replace: true });
  };

  const testFor = (topic: string) => tests.data?.find((t) => t.topic === topic);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Анализ ошибок</h1>
          <p>Где вы ошибаетесь чаще всего — по ответам во всех тестах.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-secondary" onClick={() => errors.refetch()} disabled={errors.isFetching}>
            <RefreshCw className={errors.isFetching ? 'spin' : undefined} /> Обновить
          </button>
        </div>
      </div>

      <div className="tabs" role="tablist">
        {[{ id: 'all', title: 'Все темы' }, ...DISCIPLINES].map((d) => (
          <button key={d.id} role="tab" aria-selected={disc === d.id} className={`tab${disc === d.id ? ' active' : ''}`} onClick={() => setDisc(d.id)}>
            {d.title}
          </button>
        ))}
      </div>

      {errors.isPending ? (
        <div className="card skeleton" style={{ height: 260 }} />
      ) : errors.isError ? (
        <div className="card">
          <EmptyState icon={ChartColumn} title="Не удалось загрузить анализ" text={describeError(errors.error)} action={<button className="btn btn-secondary btn-sm" onClick={() => errors.refetch()}>Повторить</button>} />
        </div>
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ChartColumn}
            title="Пока нечего анализировать"
            text="Сервер собирает статистику по ответам в тестах. Пройдите хотя бы один тест из этого раздела."
            action={
              <button className="btn btn-primary btn-sm" onClick={() => navigate(disc === 'all' ? '/tests' : `/tests?discipline=${disc}`)}>
                Перейти к тестам
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="analysis-top">
            <section className="card analysis-donut">
              <Donut value={overall.correctPct} label="Верных ответов" tone={severity(100 - overall.correctPct).tone} size={190} tooltip={<>Верно <b>{overall.total - overall.errors}</b> из {overall.total}</>} />
            </section>
            <section className="card analysis-kpis">
              <Kpi icon={ListChecks} tone="blue" label="Ответов проверено" value={overall.total} />
              <Kpi icon={ChartColumn} tone="red" label="Ошибок" value={overall.errors} />
              <Kpi icon={Target} tone="orange" label="Слабая тема" value={weakest ? topicMeta(weakest.topic).label : '—'} sub={weakest ? `${errorRate(weakest)}% ошибок` : undefined} />
              <Kpi icon={Trophy} tone="green" label="Сильная тема" value={strongest ? topicMeta(strongest.topic).label : '—'} sub={strongest ? `${errorRate(strongest)}% ошибок` : undefined} />
            </section>
          </div>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">
                <ChartColumn /> Ошибки по темам
              </h2>
              <span className="legend-note">
                <i className="dot" style={{ background: 'var(--red)' }} /> ≥ 50% — пробел
                <i className="dot" style={{ background: 'var(--orange)' }} /> 25–49% — повторить
                <i className="dot" style={{ background: 'var(--green)' }} /> &lt; 25% — хорошо
              </span>
            </div>
            <div className="analysis-rows">
              {rows.map((r) => {
                const rate = errorRate(r);
                const sev = severity(rate);
                const meta = topicMeta(r.topic);
                const course = courseByTopic(r.topic);
                const test = testFor(r.topic);
                const Icon = meta.icon;
                return (
                  <div key={r.topic} id={`topic-${r.topic}`} className={`analysis-row${focus === r.topic ? ' is-focus' : ''}`}>
                    <span className={`tile sm tone-${meta.tone}`}>
                      <Icon />
                    </span>
                    <div className="analysis-row-main">
                      <div className="row wrap" style={{ gap: 8 }}>
                        <strong>{meta.label}</strong>
                        <Badge tone={sev.tone}>{sev.label}</Badge>
                      </div>
                      <BarList rows={[{ key: r.topic, label: `${r.errors} из ${r.total} ответов — ошибки`, value: rate, tone: sev.tone }]} />
                    </div>
                    <div className="analysis-row-actions">
                      {course && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            startCourse(course.id);
                            navigate(`/courses/${course.id}/${courseState(course, courses[course.id]).next.id}`);
                          }}
                        >
                          <BookOpen /> Курс
                        </button>
                      )}
                      {meta.sample && (
                        <button className="btn btn-ghost btn-sm" disabled={start.isPending} onClick={() => start.mutate({ latex: meta.sample, topic: r.topic })}>
                          <Sparkles /> Разобрать с ИИ
                        </button>
                      )}
                      {test && (
                        <button className="btn btn-soft btn-sm" onClick={() => navigate(`/tests?topic=${r.topic}`)}>
                          <ClipboardList /> Перепройти тест
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2 className="card-title">
                <ListChecks /> План подготовки к пересдаче
              </h2>
            </div>
            {plan.length === 0 ? (
              <p className="muted">Серьёзных пробелов нет — доля ошибок по всем темам ниже 25%. Закрепите результат, пройдя тесты ещё раз.</p>
            ) : (
              <ol className="plan">
                {plan.map((r) => {
                  const meta = topicMeta(r.topic);
                  const course = courseByTopic(r.topic);
                  const cs = course ? courseState(course, courses[course.id]) : null;
                  return (
                    <li key={r.topic}>
                      <strong>{meta.label}</strong> <span className="muted">— {errorRate(r)}% ошибок</span>
                      <ul>
                        {course && cs && (
                          <li>
                            {cs.status === 'completed' ? 'Повторите' : cs.status === 'in_progress' ? 'Продолжите' : 'Пройдите'} курс «{course.title}»
                            {cs.status !== 'completed' && <> — следующий урок: «{cs.next.title}»</>}.
                          </li>
                        )}
                        {meta.sample && <li>Решите похожую задачу с репетитором: начните с подсказки, а не с полного решения.</li>}
                        {testFor(r.topic) && <li>Перепройдите тест «{testFor(r.topic)!.title}» и сравните результат.</li>}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, tone, label, value, sub }: { icon: typeof Target; tone: string; label: string; value: string | number; sub?: string }) {
  return (
    <div className="kpi">
      <span className={`tile sm tone-${tone}`}>
        <Icon />
      </span>
      <div style={{ minWidth: 0 }}>
        <span className="muted small">{label}</span>
        <strong className="kpi-value">{value}</strong>
        {sub && <span className="muted small">{sub}</span>}
      </div>
    </div>
  );
}
