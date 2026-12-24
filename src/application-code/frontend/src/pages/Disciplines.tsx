import { ArrowRight, BookOpen, ChartColumn, ClipboardList } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { Badge, Bar } from '../components/ui/Badge';
import { COURSES } from '../content/courses';
import { DISCIPLINES } from '../content/disciplines';
import { useErrorsByTopic, useTests } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { fmtDate } from '../lib/format';
import { attemptPct, courseState, errorRate, latestByTest, outcome, OUTCOME_META, severity } from '../lib/stats';
import { topicMeta } from '../lib/topics';
import { useApp, useModeAttempts } from '../store/app';

export function Disciplines() {
  usePageTitle('Мои дисциплины');
  const tests = useTests();
  const errors = useErrorsByTopic();
  const attempts = useModeAttempts();
  const courses = useApp((s) => s.courses);
  const threshold = useApp((s) => s.settings.passThreshold);
  const navigate = useNavigate();
  const latest = latestByTest(attempts);

  // Темы тестов, которые не попали ни в одну дисциплину, показываем отдельно.
  const known = new Set(DISCIPLINES.flatMap((d) => d.topics));
  const extraTopics = [...new Set((tests.data ?? []).map((t) => t.topic ?? 'other').filter((t) => !known.has(t)))];
  const list = extraTopics.length
    ? [...DISCIPLINES, { id: 'other', title: 'Другое', description: 'Тесты по темам вне основных разделов.', topics: extraTopics, icon: topicMeta('other').icon, tone: 'gray' as const }]
    : DISCIPLINES;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Мои дисциплины</h1>
          <p>Разделы математики, тесты по ним и то, где у вас пробелы.</p>
        </div>
      </div>

      <div className="stack loose">
        {list.map((d) => {
          const dTests = (tests.data ?? []).filter((t) => d.topics.includes(t.topic ?? 'other'));
          const dCourses = COURSES.filter((c) => c.discipline === d.id);
          const results = dTests.map((t) => latest.get(t.id)).filter((a): a is NonNullable<typeof a> => !!a);
          const passed = results.filter((a) => outcome(a, threshold) === 'passed').length;
          const status =
            results.length === 0
              ? { label: 'Не начата', tone: 'gray' as const }
              : passed === dTests.length
                ? { label: 'Сдана', tone: 'green' as const }
                : results.some((a) => outcome(a, threshold) !== 'passed')
                  ? { label: 'Есть пробелы', tone: 'red' as const }
                  : { label: 'В процессе', tone: 'blue' as const };
          const coursePct = dCourses.length
            ? Math.round(dCourses.reduce((n, c) => n + courseState(c, courses[c.id]).pct, 0) / dCourses.length)
            : 0;
          const Icon = d.icon;

          return (
            <section key={d.id} className="card discipline">
              <div className="discipline-head">
                <span className={`tile tone-${d.tone}`}>
                  <Icon />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row wrap" style={{ gap: 10 }}>
                    <h2 style={{ fontSize: 18 }}>{d.title}</h2>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>
                  <p className="muted">{d.description}</p>
                </div>
                <div className="discipline-kpis">
                  <div>
                    <span className="muted small">Тесты сданы</span>
                    <strong className="num">
                      {passed}/{dTests.length}
                    </strong>
                  </div>
                  <div>
                    <span className="muted small">Курсы</span>
                    <strong className="num">{coursePct}%</strong>
                  </div>
                </div>
              </div>

              <div className="topic-table">
                <div className="topic-table-head">
                  <span>Тема</span>
                  <span>Доля ошибок</span>
                  <span>Последний тест</span>
                  <span>Курс</span>
                  <span />
                </div>
                {d.topics.map((topic) => {
                  const meta = topicMeta(topic);
                  const err = errors.data?.find((r) => r.topic === topic);
                  const rate = err ? errorRate(err) : null;
                  const sev = rate !== null ? severity(rate) : null;
                  const test = dTests.find((t) => t.topic === topic);
                  const last = test ? latest.get(test.id) : undefined;
                  const course = COURSES.find((c) => c.topic === topic);
                  const cs = course ? courseState(course, courses[course.id]) : null;
                  const TIcon = meta.icon;
                  return (
                    <div key={topic} className="topic-table-row">
                      <span className="row">
                        <span className={`tile sm tone-${meta.tone}`}>
                          <TIcon />
                        </span>
                        <strong>{meta.label}</strong>
                      </span>
                      <span className="row">
                        {rate === null ? (
                          <span className="muted small">нет ответов</span>
                        ) : (
                          <>
                            <Bar value={rate} tone={sev!.tone} thin label={`Ошибок ${rate}%`} />
                            <span className="num small" style={{ width: 36, textAlign: 'right' }}>
                              {rate}%
                            </span>
                          </>
                        )}
                      </span>
                      <span>
                        {last ? (
                          <span className="stack tight" style={{ gap: 2 }}>
                            <Badge tone={OUTCOME_META[outcome(last, threshold)].tone}>
                              {OUTCOME_META[outcome(last, threshold)].label}
                              {last.status === 'SUBMITTED' && ` · ${attemptPct(last)}/100`}
                            </Badge>
                            <small className="muted">{fmtDate(last.startedAt)}</small>
                          </span>
                        ) : (
                          <span className="muted small">{test ? 'не проходили' : 'нет теста'}</span>
                        )}
                      </span>
                      <span>
                        {cs ? (
                          <span className="row">
                            <Bar value={cs.pct} thin label={`Курс пройден на ${cs.pct}%`} />
                            <span className="num small" style={{ width: 36, textAlign: 'right' }}>
                              {cs.pct}%
                            </span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </span>
                      <span className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                        {course && (
                          <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/courses/${course.id}`)} title="Открыть курс">
                            <BookOpen /> Курс
                          </button>
                        )}
                        {test && (
                          <button className="btn btn-soft btn-sm" onClick={() => navigate(`/tests?topic=${topic}`)} title="Перейти к тесту">
                            <ClipboardList /> Тест
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="row wrap" style={{ justifyContent: 'flex-end', marginTop: 14, gap: 8 }}>
                <Link to={`/analysis?discipline=${d.id}`} className="btn btn-secondary btn-sm">
                  <ChartColumn /> Анализ ошибок
                </Link>
                <Link to={`/courses?discipline=${d.id}`} className="btn btn-secondary btn-sm">
                  <BookOpen /> Все курсы раздела
                </Link>
                <Link to={`/tests?discipline=${d.id}`} className="btn btn-primary btn-sm">
                  Тесты раздела <ArrowRight />
                </Link>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
