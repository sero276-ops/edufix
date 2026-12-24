import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ChartColumn,
  CircleCheck,
  CircleX,
  Clock,
  Hourglass,
  LoaderCircle,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldX,
  Sparkles,
  TriangleAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { api, describeError, isApiError, type AttemptDto } from '../../api';
import { Badge } from '../../components/ui/Badge';
import { Donut } from '../../components/ui/Charts';
import { EmptyState } from '../../components/ui/EmptyState';
import { Tex } from '../../components/ui/Tex';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../components/ui/Toaster';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useStartProblem } from '../../hooks/useProblems';
import { useStartTest } from '../../hooks/useStartTest';
import { fmtDate, fmtDuration, fmtTime } from '../../lib/format';
import { attemptPct, outcome, OUTCOME_META } from '../../lib/stats';
import { topicMeta } from '../../lib/topics';
import { useApp, useMode, type AnnulReason, type AttemptRecord } from '../../store/app';

const HEARTBEAT_MS = 10_000;
const MAX_WARNINGS = 3;
const AUTO_SUBMIT_MS = 2_000; // отправляем чуть раньше серверного дедлайна, чтобы успеть до EXPIRED

type Phase = 'checking' | 'active' | 'final' | 'missing';

export function TestRoom() {
  const { attemptId = '' } = useParams();
  const record = useApp((s) => s.attempts.find((a) => a.attemptId === attemptId));
  usePageTitle(record ? `Тест: ${record.title}` : 'Тест');
  const [phase, setPhase] = useState<Phase>(record && record.status !== 'IN_PROGRESS' ? 'final' : 'checking');
  const [remote, setRemote] = useState<AttemptDto | null>(null);
  const [remoteError, setRemoteError] = useState<unknown>(null);
  const qc = useQueryClient();
  const mode = useMode();

  /** Единая точка завершения: пишем статус с сервера в локальную историю и показываем итог. */
  const finalize = useCallback(
    (s: AttemptDto, reason?: AnnulReason) => {
      const { attempts, updateAttempt, notify } = useApp.getState();
      const rec = attempts.find((a) => a.attemptId === s.id);
      if (rec && rec.status === 'IN_PROGRESS') {
        const annulReason = s.status === 'ANNULLED' ? (reason ?? rec.annulReason ?? 'connection') : undefined;
        updateAttempt(s.id, { status: s.status, score: s.score, finishedAt: Date.now(), annulReason });
        const next = { ...rec, status: s.status, score: s.score };
        const o = outcome(next, useApp.getState().settings.passThreshold);
        if (o === 'passed') notify({ kind: 'success', title: `Тест «${rec.title}» сдан`, text: `Результат ${attemptPct(next)}/100`, to: `/tests/attempt/${s.id}` });
        else if (o === 'failed') notify({ kind: 'warning', title: `Тест «${rec.title}» не сдан`, text: `Результат ${attemptPct(next)}/100 — посмотрите анализ ошибок`, to: '/analysis' });
        else if (o === 'annulled') notify({ kind: 'danger', title: `Попытка «${rec.title}» аннулирована`, text: REASONS[annulReason ?? 'connection'], to: `/tests/attempt/${s.id}` });
        else if (o === 'expired') notify({ kind: 'warning', title: `Время на тест «${rec.title}» вышло`, to: `/tests/attempt/${s.id}` });
      }
      qc.invalidateQueries({ queryKey: [mode, 'errors-by-topic'] });
      setPhase('final');
    },
    [qc, mode],
  );

  // При открытии сверяемся с сервером: попытка могла быть аннулирована, пока вкладка была закрыта.
  useEffect(() => {
    if (phase !== 'checking') return;
    let cancelled = false;
    (async () => {
      try {
        let s = await api().getAttempt(attemptId);
        const rec = useApp.getState().attempts.find((a) => a.attemptId === attemptId);
        // Вкладку закрывали (pagehide успел записать причину), но маячок не дошёл — правило всё равно действует.
        if (s.status === 'IN_PROGRESS' && rec?.strict && (rec.annulReason === 'tab_closed' || rec.warnings >= MAX_WARNINGS)) {
          s = await api().annul(attemptId);
        }
        if (cancelled) return;
        if (!rec) {
          setRemote(s);
          setPhase('missing');
        } else if (s.status === 'IN_PROGRESS' && rec.questions.length) {
          setPhase('active');
        } else {
          finalize(s);
        }
      } catch (e) {
        if (cancelled) return;
        setRemoteError(e);
        const rec = useApp.getState().attempts.find((a) => a.attemptId === attemptId);
        setPhase(rec && rec.status !== 'IN_PROGRESS' ? 'final' : 'missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phase, attemptId, finalize]);

  if (phase === 'checking') {
    return (
      <div className="page">
        <div className="card" style={{ display: 'grid', placeItems: 'center', padding: 60 }}>
          <LoaderCircle className="spin" size={28} />
          <p className="muted" style={{ marginTop: 12 }}>
            Проверяем статус попытки на сервере…
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'missing' || !record) {
    return <MissingAttempt remote={remote} error={remoteError} />;
  }

  if (phase === 'active') return <ActiveTest record={record} finalize={finalize} />;
  return <ResultView record={record} />;
}

/* ====================================================================== */

function ActiveTest({ record, finalize }: { record: AttemptRecord; finalize: (s: AttemptDto, reason?: AnnulReason) => void }) {
  const id = record.attemptId;
  const updateAttempt = useApp((s) => s.updateAttempt);
  const [net, setNet] = useState<'ok' | 'bad' | 'pending'>('pending');
  const [now, setNow] = useState(Date.now());
  const [warnOpen, setWarnOpen] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const autoSent = useRef(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const deadline = record.startedAt + record.timeLimitS * 1000;
  const remaining = deadline - now;
  const answered = record.questions.filter((q) => (record.answers[q.id] ?? '').trim()).length;

  // --- heartbeat: браузер только сообщает, сервер решает ---
  useEffect(() => {
    let stopped = false;
    const beat = async () => {
      try {
        const s = await api().heartbeat(id);
        if (stopped) return;
        setNet('ok');
        if (s.status !== 'IN_PROGRESS') finalize(s);
      } catch (e) {
        if (stopped) return;
        setNet('bad');
        if (isApiError(e, 404)) toast.error(describeError(e, 'attempt'));
      }
    };
    beat();
    const t = setInterval(beat, HEARTBEAT_MS);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, [id, finalize]);

  // --- закрытие/перезагрузка вкладки ---
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onPageHide = () => {
      if (!record.strict) return; // без строгого режима сработает только серверное правило 30 с
      useApp.getState().updateAttempt(id, { annulReason: 'tab_closed' });
      api().annulOnUnload(id);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [id, record.strict]);

  // --- переключение вкладок ---
  useEffect(() => {
    if (!record.strict) return;
    const onVis = () => {
      const cur = useApp.getState().attempts.find((a) => a.attemptId === id);
      if (!cur || cur.status !== 'IN_PROGRESS') return;
      if (document.visibilityState === 'hidden') {
        const warnings = cur.warnings + 1;
        if (warnings >= MAX_WARNINGS) {
          useApp.getState().updateAttempt(id, { warnings, annulReason: 'tab_switch' });
          api().annulOnUnload(id);
        } else {
          useApp.getState().updateAttempt(id, { warnings });
        }
      } else if (cur.warnings >= MAX_WARNINGS) {
        api()
          .annul(id)
          .then((s) => finalize(s, 'tab_switch'))
          .catch(() => api().getAttempt(id).then((s) => finalize(s, 'tab_switch')).catch(() => {}));
      } else if (cur.warnings > 0) {
        setWarnOpen(true);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [id, record.strict, finalize]);

  // --- уход на другую страницу сайта ---
  const blocker = useBlocker(({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname);
  const [leaving, setLeaving] = useState(false);

  // --- таймер ---
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const submit = useCallback(
    async (auto = false) => {
      if (submitting) return;
      setSubmitting(true);
      setConfirmSubmit(false);
      const answers = useApp.getState().attempts.find((a) => a.attemptId === id)?.answers ?? {};
      try {
        const s = await api().submit(id, answers);
        if (auto) toast.info('Время вышло — ответы отправлены автоматически');
        finalize(s);
      } catch (e) {
        if (isApiError(e, 409) || isApiError(e, 404)) {
          try {
            finalize(await api().getAttempt(id));
          } catch {
            toast.error(describeError(e, 'submit'));
          }
        } else {
          toast.error(describeError(e, 'submit'));
          setSubmitting(false);
          autoSent.current = false;
        }
      }
    },
    [id, finalize, submitting],
  );

  useEffect(() => {
    if (remaining <= AUTO_SUBMIT_MS && !autoSent.current) {
      autoSent.current = true;
      submit(true);
    }
  }, [remaining, submit]);

  const meta = topicMeta(record.topic);
  const low = remaining < 60_000;

  return (
    <div className="page test-room">
      <div className="test-bar card">
        <div style={{ minWidth: 0 }}>
          <h1 className="test-title">{record.title}</h1>
          <span className="muted small">
            {meta.label} · начат в {fmtTime(record.startedAt)}
          </span>
        </div>
        <div className="test-bar-right">
          <span className={`net ${net}`} title="Сигнал серверу каждые 10 секунд">
            {net === 'bad' ? <WifiOff size={16} /> : <Wifi size={16} />}
            {net === 'ok' ? 'Связь с сервером' : net === 'bad' ? 'Нет связи' : 'Подключение…'}
          </span>
          {record.strict && (
            <span className={`warn-count${record.warnings ? ' has' : ''}`} title="Переключения на другие вкладки">
              <ShieldAlert size={16} /> {record.warnings}/{MAX_WARNINGS}
            </span>
          )}
          <span className={`timer num${low ? ' low' : ''}`} aria-live="off">
            <Clock size={18} /> {fmtDuration(remaining / 1000)}
          </span>
          <button className="btn btn-primary" onClick={() => setConfirmSubmit(true)} disabled={submitting}>
            {submitting ? <LoaderCircle className="spin" /> : <Send />} Завершить
          </button>
        </div>
      </div>

      {net === 'bad' && (
        <div className="alert danger">
          <WifiOff />
          <div className="alert-body">
            <strong>Сервер не отвечает</strong>
            <p>Если связь не восстановится за 30 секунд, сервер аннулирует попытку. Проверьте интернет.</p>
          </div>
        </div>
      )}
      {record.strict && (
        <div className="alert info">
          <ShieldAlert />
          <div className="alert-body">
            Строгий режим: закрытие вкладки сразу аннулирует попытку, переключение вкладки — предупреждение (на третий раз — аннулирование).
          </div>
        </div>
      )}

      <div className="test-layout">
        <div className="stack loose" style={{ minWidth: 0 }}>
          {record.questions.map((q, i) => {
            const value = record.answers[q.id] ?? '';
            return (
              <section key={q.id} id={`q-${i}`} className="card question">
                <div className="row between">
                  <span className="muted small">
                    Вопрос {i + 1} из {record.questions.length}
                  </span>
                  <span className="chip">{q.points} балл{q.points === 1 ? '' : q.points < 5 ? 'а' : 'ов'}</span>
                </div>
                <div className="question-tex">
                  <Tex tex={q.latex} display />
                </div>
                <div className="field">
                  <label htmlFor={`ans-${q.id}`}>Ваш ответ</label>
                  <input
                    id={`ans-${q.id}`}
                    ref={(el) => {
                      inputs.current[i] = el;
                    }}
                    className="input answer-input"
                    value={value}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Например: 6, -3 или 2/3"
                    onChange={(e) => updateAttempt(record.attemptId, { answers: { ...record.answers, [q.id]: e.target.value } })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const next = inputs.current[i + 1];
                        if (next) next.focus();
                        else setConfirmSubmit(true);
                      }
                    }}
                    disabled={submitting}
                  />
                </div>
              </section>
            );
          })}
        </div>

        <aside className="card test-nav">
          <h3>Навигация</h3>
          <div className="q-grid">
            {record.questions.map((q, i) => (
              <button
                key={q.id}
                className={`q-cell${(record.answers[q.id] ?? '').trim() ? ' done' : ''}`}
                onClick={() => {
                  document.getElementById(`q-${i}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  inputs.current[i]?.focus({ preventScroll: true });
                }}
                aria-label={`Вопрос ${i + 1}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="muted small">
            Отвечено {answered} из {record.questions.length}
          </p>
          <button className="btn btn-primary btn-block" onClick={() => setConfirmSubmit(true)} disabled={submitting}>
            Завершить тест
          </button>
        </aside>
      </div>

      <Modal
        open={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        title="Отправить ответы?"
        icon={
          <span className="tile tone-primary">
            <Send />
          </span>
        }
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setConfirmSubmit(false)}>
              Вернуться к тесту
            </button>
            <button className="btn btn-primary" onClick={() => submit(false)}>
              Отправить
            </button>
          </>
        }
      >
        {answered < record.questions.length ? (
          <p>
            Без ответа осталось <b>{record.questions.length - answered}</b> из {record.questions.length} вопросов — они будут засчитаны как неверные.
          </p>
        ) : (
          <p>Все вопросы отвечены. После отправки изменить ответы будет нельзя.</p>
        )}
      </Modal>

      <Modal
        open={warnOpen}
        onClose={() => setWarnOpen(false)}
        persistent
        icon={
          <span className="tile tone-orange">
            <TriangleAlert />
          </span>
        }
        title={`Предупреждение ${record.warnings} из ${MAX_WARNINGS}`}
        actions={
          <button className="btn btn-primary" onClick={() => setWarnOpen(false)}>
            Понятно, продолжить
          </button>
        }
      >
        <p>
          Вы переключились на другую вкладку или свернули браузер. {MAX_WARNINGS - record.warnings === 1 ? 'Ещё одно переключение' : `Ещё ${MAX_WARNINGS - record.warnings} переключения`} —
          и попытка будет аннулирована.
        </p>
      </Modal>

      <Modal
        open={blocker.state === 'blocked'}
        onClose={() => !leaving && blocker.reset?.()}
        icon={
          <span className="tile tone-red">
            <ShieldX />
          </span>
        }
        title="Выйти из теста?"
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => blocker.reset?.()} disabled={leaving}>
              Остаться
            </button>
            <button
              className="btn btn-danger"
              disabled={leaving}
              onClick={async () => {
                setLeaving(true);
                try {
                  finalize(await api().annul(id), 'left_page');
                } catch {
                  useApp.getState().updateAttempt(id, { annulReason: 'left_page' });
                  api().annulOnUnload(id);
                }
                blocker.proceed?.();
              }}
            >
              {leaving && <LoaderCircle className="spin" />} Выйти и аннулировать
            </button>
          </>
        }
      >
        Если уйти со страницы теста, попытка будет аннулирована. Открыть её снова будет нельзя — только начать новую.
      </Modal>
    </div>
  );
}

/* ====================================================================== */

const REASONS: Record<AnnulReason, string> = {
  tab_closed: 'Вкладка с тестом была закрыта или перезагружена.',
  tab_switch: `Вы ${MAX_WARNINGS} раза переключались на другую вкладку.`,
  left_page: 'Вы ушли со страницы теста.',
  connection: 'Сервер не получал сигнал от браузера больше 30 секунд — вкладка была закрыта или пропала сеть.',
};

function ResultView({ record }: { record: AttemptRecord }) {
  const threshold = useApp((s) => s.settings.passThreshold);
  const navigate = useNavigate();
  const startTest = useStartTest();
  const startProblem = useStartProblem();
  const o = outcome(record, threshold);
  const pct = attemptPct(record);
  const meta = topicMeta(record.topic);
  const spent = record.finishedAt ? (record.finishedAt - record.startedAt) / 1000 : null;

  const retake = () =>
    startTest.mutate({ id: record.testId, title: record.title, topic: record.topic, time_limit_s: record.timeLimitS, strict_mode: record.strict });

  return (
    <div className="page">
      <Link to="/tests" className="card-link back-link">
        <ArrowLeft /> Все тесты
      </Link>

      <section className="card result-hero">
        {o === 'passed' || o === 'failed' ? (
          <Donut value={pct} label="Результат" tone={o === 'passed' ? 'green' : pct >= 40 ? 'orange' : 'red'} size={170} tooltip={<>Набрано {record.score} из {record.maxScore} баллов</>} />
        ) : (
          <span className={`tile ${o === 'annulled' ? 'tone-red' : 'tone-orange'}`} style={{ width: 96, height: 96, borderRadius: 24 }}>
            {o === 'annulled' ? <ShieldX size={44} /> : <Hourglass size={44} />}
          </span>
        )}
        <div className="result-text">
          <span className="muted small">
            {meta.label} · {fmtDate(record.startedAt)}, {fmtTime(record.startedAt)}
          </span>
          <h1>{record.title}</h1>
          <div className="row wrap" style={{ gap: 8 }}>
            <Badge tone={OUTCOME_META[o].tone}>
              {o === 'passed' ? <CircleCheck /> : <CircleX />} {OUTCOME_META[o].label}
            </Badge>
            {(o === 'passed' || o === 'failed') && (
              <span className="muted">
                {record.score} из {record.maxScore} баллов · проходной {threshold}%
              </span>
            )}
            {spent !== null && o !== 'annulled' && <span className="muted">· время {fmtDuration(spent)}</span>}
          </div>
          {o === 'annulled' && (
            <p className="result-reason">
              {REASONS[record.annulReason ?? 'connection']} Статус хранится на сервере, поэтому вернуться к этой попытке нельзя.
            </p>
          )}
          {o === 'expired' && <p className="result-reason">Ответы не были отправлены до окончания времени. Попытка закрыта сервером.</p>}
          {o === 'failed' && <p className="result-reason">Не страшно: посмотрите, в каких темах ошибки, и разберите задачи с репетитором.</p>}
          <div className="row wrap" style={{ gap: 8, marginTop: 6 }}>
            <button className="btn btn-primary" onClick={retake} disabled={startTest.isPending}>
              {startTest.isPending ? <LoaderCircle className="spin" /> : <RotateCcw />} Пройти снова
            </button>
            <button className="btn btn-secondary" onClick={() => navigate(`/analysis?topic=${record.topic ?? ''}`)}>
              <ChartColumn /> Анализ ошибок
            </button>
          </div>
        </div>
      </section>

      {record.questions.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Вопросы и ваши ответы</h2>
            <span className="muted small">Сервер не раскрывает правильные ответы — разберите сомнительные с репетитором</span>
          </div>
          <div className="answer-list">
            {record.questions.map((q, i) => (
              <div key={q.id} className="answer-row">
                <span className="muted small num">{i + 1}.</span>
                <div className="answer-q">
                  <Tex tex={q.latex} />
                </div>
                <span className="answer-given">{record.answers[q.id]?.trim() ? record.answers[q.id] : <span className="muted">нет ответа</span>}</span>
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={startProblem.isPending}
                  onClick={() => startProblem.mutate({ latex: q.latex.replace(/,\s*(\\;\s*)?x\s*=\s*\?\s*$/, '').trim() || q.latex, topic: record.topic ?? undefined })}
                >
                  <Sparkles /> Разобрать
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function MissingAttempt({ remote, error }: { remote: AttemptDto | null; error: unknown }) {
  const navigate = useNavigate();
  return (
    <div className="page">
      <div className="card">
        <EmptyState
          icon={ShieldAlert}
          title={remote ? `Попытка: ${OUTCOME_META[remote.status === 'SUBMITTED' ? 'passed' : remote.status === 'ANNULLED' ? 'annulled' : remote.status === 'EXPIRED' ? 'expired' : 'in_progress'].label}` : 'Попытка не найдена'}
          text={
            remote
              ? remote.status === 'IN_PROGRESS'
                ? 'Эта попытка начата в другом браузере — вопросы доступны только там.'
                : `Статус на сервере: ${remote.status}${remote.score !== null ? `, баллы: ${remote.score}` : ''}.`
              : error
                ? describeError(error, 'attempt')
                : 'Ссылка устарела или попытка была удалена.'
          }
          action={
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/tests')}>
              К тестам
            </button>
          }
        />
      </div>
    </div>
  );
}
