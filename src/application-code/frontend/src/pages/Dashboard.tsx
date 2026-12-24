import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChartColumn,
  CircleCheck,
  CircleX,
  ClipboardList,
  FileText,
  LoaderCircle,
  Paperclip,
  Send,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { describeError } from '../api';
import { Badge } from '../components/ui/Badge';
import { BarList, Donut } from '../components/ui/Charts';
import { EmptyState } from '../components/ui/EmptyState';
import { Tex } from '../components/ui/Tex';
import { toast } from '../components/ui/Toaster';
import { COURSES } from '../content/courses';
import { DISCIPLINES } from '../content/disciplines';
import { useErrorsByTopic } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { useRecognize, useStartProblem } from '../hooks/useProblems';
import { fmtDate, plural } from '../lib/format';
import { encodeImageFile } from '../lib/image';
import { attemptPct, courseState, errorRate, latestByTest, learningSummary, OUTCOME_META, outcome, overallCorrect, severity, sortedAttempts } from '../lib/stats';
import { topicMeta } from '../lib/topics';
import { useApp, useModeAttempts } from '../store/app';

const EXAMPLES = [
  { text: 'Реши по шагам: 2x + 5 = 17', latex: '2x + 5 = 17', topic: 'linear_equations' },
  { text: 'Как решить x² − 5x + 6 = 0?', latex: 'x^2 - 5x + 6 = 0', topic: 'quadratic_equations' },
  { text: 'Найди производную (3x² + 1)⁵', latex: "f(x) = (3x^2 + 1)^5,\\; f'(x) = ?", topic: 'derivatives' },
  { text: 'Вычисли ∫₀² 2x dx', latex: '\\int_0^2 2x\\,dx', topic: 'integrals' },
];

export function Dashboard() {
  usePageTitle('Личный кабинет');
  const settings = useApp((s) => s.settings);
  const courses = useApp((s) => s.courses);
  const attempts = useModeAttempts();
  const navigate = useNavigate();

  const latest = latestByTest(attempts);
  const failedTests = [...latest.values()].filter((a) => outcome(a, settings.passThreshold) !== 'passed').length;
  const learning = learningSummary(courses);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Здравствуйте, {settings.firstName || 'студент'} 👋</h1>
          <p>Продолжайте учиться и закрывайте свои пробелы. Мы поможем!</p>
        </div>
      </div>

      <div className="grid grid-4">
        <StatCard tone="red" icon={CircleX} label="Не сдано тестов" value={failedTests} onClick={() => navigate('/progress?filter=failed#results')} />
        <StatCard tone="blue" icon={BookOpen} label="В процессе обучения" value={learning.inProgress} onClick={() => navigate('/courses?tab=in_progress')} />
        <StatCard tone="solid-green" icon={CircleCheck} label="Пройдено курсов" value={learning.completed} onClick={() => navigate('/courses?tab=completed')} />
        <StatCard tone="violet" icon={ChartColumn} label="Средний прогресс" value={`${learning.avgPct}%`} onClick={() => navigate('/progress')} />
      </div>

      <div className="grid grid-2">
        <RecentResults />
        <ErrorsCard />
      </div>

      <div className="grid grid-2">
        <RecommendedCourses />
        <AssistantCard />
      </div>
    </div>
  );
}

function StatCard({ tone, icon: Icon, label, value, onClick }: { tone: string; icon: typeof BookOpen; label: string; value: number | string; onClick: () => void }) {
  return (
    <button className="card stat" onClick={onClick}>
      <span className={`tile ${tone.startsWith('solid') ? tone : `tone-${tone}`}`}>
        <Icon />
      </span>
      <span className="stat-body">
        <span className="stat-label">{label}</span>
        <span className="stat-value num">{value}</span>
      </span>
    </button>
  );
}

function RecentResults() {
  const attempts = useModeAttempts();
  const threshold = useApp((s) => s.settings.passThreshold);
  const navigate = useNavigate();
  const recent = sortedAttempts(attempts).slice(0, 4);

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">
          <ClipboardList /> Последние результаты
        </h2>
        <Link to="/progress#results" className="card-link">
          Все результаты <ArrowRight />
        </Link>
      </div>
      {recent.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Пока нет результатов"
          text="Пройдите первый тест — здесь появятся баллы и статус по каждой попытке."
          action={
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/tests')}>
              Перейти к тестам
            </button>
          }
        />
      ) : (
        <div className="result-list">
          {recent.map((a) => {
            const o = outcome(a, threshold);
            const meta = OUTCOME_META[o];
            const Icon = topicMeta(a.topic).icon;
            return (
              <button key={a.attemptId} className="result-row" onClick={() => navigate(`/tests/attempt/${a.attemptId}`)}>
                <span className={`tile sm tone-${o === 'passed' ? 'green' : o === 'in_progress' ? 'blue' : o === 'expired' ? 'orange' : 'red'}`}>
                  <Icon />
                </span>
                <span className="result-main">
                  <strong>{a.title}</strong>
                  <small>{fmtDate(a.startedAt)}</small>
                </span>
                <span className="result-score num">{o === 'in_progress' || o === 'annulled' ? '—' : `${attemptPct(a)}/100`}</span>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ErrorsCard() {
  const errors = useErrorsByTopic();
  const navigate = useNavigate();
  const [disc, setDisc] = useState('all');

  const rows = useMemo(() => {
    const all = errors.data ?? [];
    const d = DISCIPLINES.find((x) => x.id === disc);
    return d ? all.filter((r) => d.topics.includes(r.topic)) : all;
  }, [errors.data, disc]);
  const overall = overallCorrect(rows);
  const sev = severity(100 - overall.correctPct);
  const title = DISCIPLINES.find((d) => d.id === disc)?.title ?? 'Все темы';

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">
          <FileText /> Анализ ошибок
          <select className="select-inline" value={disc} onChange={(e) => setDisc(e.target.value)} aria-label="Дисциплина">
            <option value="all">Все темы</option>
            {DISCIPLINES.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </h2>
        <Link to={disc === 'all' ? '/analysis' : `/analysis?discipline=${disc}`} className="card-link">
          Подробнее <ArrowRight />
        </Link>
      </div>
      {errors.isPending ? (
        <div className="errors-layout">
          <div className="skeleton" style={{ width: 176, height: 176, borderRadius: '50%' }} />
          <div className="stack" style={{ flex: 1 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 14 }} />
            ))}
          </div>
        </div>
      ) : errors.isError ? (
        <EmptyState icon={ChartColumn} title="Не удалось загрузить анализ" text={describeError(errors.error)} action={<button className="btn btn-secondary btn-sm" onClick={() => errors.refetch()}>Повторить</button>} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={ChartColumn}
          title={`Нет данных: ${title}`}
          text="Анализ строится по ответам в тестах. Пройдите тест — и здесь появится распределение ошибок по темам."
          action={
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/tests')}>
              Пройти тест
            </button>
          }
        />
      ) : (
        <div className="errors-layout">
          <Donut value={overall.correctPct} label="Общий результат" tone={sev.tone} tooltip={<>Верно <b>{overall.total - overall.errors}</b> из {overall.total} ответов</>} />
          <div className="errors-side">
            <h3>Распределение ошибок по темам:</h3>
            <BarList
              rows={[...rows]
                .sort((a, b) => errorRate(b) - errorRate(a))
                .map((r) => {
                  const rate = errorRate(r);
                  return {
                    key: r.topic,
                    label: topicMeta(r.topic).label,
                    value: rate,
                    tone: severity(rate).tone,
                    tooltip: (
                      <>
                        Ошибок <b>{r.errors}</b> из {r.total} · {severity(rate).label}
                      </>
                    ),
                    onClick: () => navigate(`/analysis?topic=${r.topic}`),
                  };
                })}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function RecommendedCourses() {
  const courses = useApp((s) => s.courses);
  const startCourse = useApp((s) => s.startCourse);
  const errors = useErrorsByTopic();
  const navigate = useNavigate();

  const list = useMemo(() => {
    const rate = (topic: string) => {
      const r = errors.data?.find((x) => x.topic === topic);
      return r ? errorRate(r) : -1;
    };
    // Сначала темы с наибольшей долей ошибок, затем начатые курсы; пройденные — в конце.
    const priority = (c: (typeof COURSES)[number], status: string) =>
      status === 'completed' ? -1 : Math.max(rate(c.topic), 0) + (status === 'in_progress' ? 30 : 0);
    return [...COURSES]
      .map((c) => ({ c, st: courseState(c, courses[c.id]) }))
      .sort((a, b) => priority(b.c, b.st.status) - priority(a.c, a.st.status))
      .slice(0, 3);
  }, [courses, errors.data]);

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">
          <CircleCheck /> Рекомендуемые курсы
        </h2>
        <Link to="/courses" className="card-link">
          Смотреть все <ArrowRight />
        </Link>
      </div>
      <div className="course-mini-grid">
        {list.map(({ c, st }) => {
          const Icon = c.icon;
          return (
            <div key={c.id} className="course-mini">
              <Link to={`/courses/${c.id}`} className="course-mini-top">
                <span className={`tile sm tone-${c.tone}`}>
                  <Icon />
                </span>
                <strong>{c.title}</strong>
              </Link>
              <p>{c.description}</p>
              <span className="course-mini-meta">
                <CalendarDays size={14} /> {c.lessons.length} {plural(c.lessons.length, 'урок', 'урока', 'уроков')}
                {st.status !== 'not_started' && <span className="muted"> · {st.pct}%</span>}
              </span>
              <button
                className="btn btn-primary btn-sm btn-block"
                onClick={() => {
                  startCourse(c.id);
                  navigate(`/courses/${c.id}/${st.next.id}`);
                }}
              >
                {st.status === 'not_started' ? 'Начать обучение' : st.status === 'completed' ? 'Повторить' : 'Продолжить'}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function AssistantCard() {
  const [text, setText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const start = useStartProblem();
  const recognize = useRecognize('photo', { navigateTo: true });
  const navigate = useNavigate();
  const busy = start.isPending || recognize.isPending;

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const img = await encodeImageFile(file);
      recognize.mutate(
        { base64: img.base64, mimeType: img.mimeType },
        { onError: (e) => toast.error(describeError(e, 'recognize')) },
      );
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <section className="card assistant-card">
      <div className="card-head">
        <h2 className="card-title">
          <Sparkles /> ИИ-ассистент
        </h2>
        <Link to="/assistant" className="card-link">
          Открыть чат <ArrowRight />
        </Link>
      </div>
      <div className="assistant-msg">
        <span className="tile sm" style={{ background: 'var(--violet)', color: '#fff' }}>
          <WandSparkles />
        </span>
        <div className="bubble">
          Привет! Я помогу разобраться с задачами, в которых у тебя есть ошибки. Напиши задачу, прикрепи фото или нарисуй её —
          я дам подсказку, следующий шаг или полное решение.
        </div>
      </div>
      <div className="assistant-examples">
        <span className="muted small">Например:</span>
        <ul>
          {EXAMPLES.map((ex) => (
            <li key={ex.text}>
              <button className="link-btn" disabled={busy} onClick={() => start.mutate({ latex: ex.latex, topic: ex.topic })}>
                {ex.text}
              </button>
            </li>
          ))}
          <li>
            <button className="link-btn" onClick={() => navigate('/assistant?tab=draw')}>
              Нарисовать задачу от руки
            </button>
          </li>
        </ul>
      </div>
      {text.trim() && (
        <div className="assistant-preview" aria-live="polite">
          <span className="muted small">Предпросмотр:</span> <Tex tex={text} />
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) start.mutate({ latex: text });
        }}
      >
        <button type="button" className="icon-btn" onClick={() => fileRef.current?.click()} disabled={busy} title="Прикрепить фото задачи (PNG/JPEG до 1 МБ)" aria-label="Прикрепить фото задачи">
          {recognize.isPending ? <LoaderCircle className="spin" /> : <Paperclip />}
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <input className="composer-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Напиши свою задачу, например 3x − 7 = 11" disabled={busy} aria-label="Задача для ИИ-ассистента" />
        <button type="submit" className="icon-btn send" disabled={!text.trim() || busy} aria-label="Отправить">
          {start.isPending ? <LoaderCircle className="spin" /> : <Send />}
        </button>
      </form>
    </section>
  );
}
