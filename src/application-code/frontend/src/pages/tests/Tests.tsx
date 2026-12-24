import { AppWindow, ClipboardList, Clock, HeartPulse, LoaderCircle, MonitorX, Play, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { describeError, type TestDto } from '../../api';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { disciplineById, disciplineOfTopic } from '../../content/disciplines';
import { useTests } from '../../hooks/queries';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useStartTest } from '../../hooks/useStartTest';
import { fmtDate, fmtMinutes } from '../../lib/format';
import { attemptPct, latestByTest, outcome, OUTCOME_META, sortedAttempts } from '../../lib/stats';
import { topicMeta } from '../../lib/topics';
import { useApp, useModeAttempts } from '../../store/app';

export function Tests() {
  usePageTitle('Тесты');
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'attempts' ? 'attempts' : 'available';
  const topic = params.get('topic');
  const disc = disciplineById(params.get('discipline'));
  const tests = useTests();
  const attempts = useModeAttempts();
  const threshold = useApp((s) => s.settings.passThreshold);
  const latest = latestByTest(attempts);
  const start = useStartTest();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<TestDto | null>(null);
  const [agree, setAgree] = useState(false);

  const list = useMemo(
    () =>
      (tests.data ?? []).filter((t) => {
        if (topic) return t.topic === topic;
        if (disc) return disc.topics.includes(t.topic ?? 'other');
        return true;
      }),
    [tests.data, topic, disc],
  );

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v === null ? next.delete(k) : next.set(k, v);
    setParams(next, { replace: true });
  };

  const running = (testId: string) => attempts.find((a) => a.testId === testId && a.status === 'IN_PROGRESS' && a.questions.length);
  const filterLabel = topic ? topicMeta(topic).label : disc?.title;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Тесты</h1>
          <p>Тесты с ограничением по времени. За правилами следит сервер, а не браузер.</p>
        </div>
      </div>

      <div className="row wrap between">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={view === 'available'} className={`tab${view === 'available' ? ' active' : ''}`} onClick={() => setParam({ view: null })}>
            Доступные <span className="tab-count">{tests.data?.length ?? ''}</span>
          </button>
          <button role="tab" aria-selected={view === 'attempts'} className={`tab${view === 'attempts' ? ' active' : ''}`} onClick={() => setParam({ view: 'attempts' })}>
            Мои попытки <span className="tab-count">{attempts.length}</span>
          </button>
        </div>
        {filterLabel && view === 'available' && (
          <button className="chip chip-active" onClick={() => setParam({ topic: null, discipline: null })}>
            Фильтр: {filterLabel} <X />
          </button>
        )}
      </div>

      {view === 'available' ? (
        <>
          <section className="rules">
            <div className="rule">
              <span className="tile sm tone-red">
                <MonitorX />
              </span>
              <div>
                <strong>Закрыли вкладку — попытка аннулирована</strong>
                <span className="muted small">Браузер успевает сообщить об этом серверу в момент закрытия.</span>
              </div>
            </div>
            <div className="rule">
              <span className="tile sm tone-orange">
                <AppWindow />
              </span>
              <div>
                <strong>Переключение вкладки — предупреждение</strong>
                <span className="muted small">На третий раз попытка аннулируется.</span>
              </div>
            </div>
            <div className="rule">
              <span className="tile sm tone-blue">
                <HeartPulse />
              </span>
              <div>
                <strong>Сигнал каждые 10 секунд</strong>
                <span className="muted small">Нет сигнала 30 секунд (сбой, нет сети) — сервер аннулирует попытку.</span>
              </div>
            </div>
          </section>

          {tests.isPending ? (
            <div className="grid grid-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="card skeleton" style={{ height: 190 }} />
              ))}
            </div>
          ) : tests.isError ? (
            <div className="card">
              <EmptyState icon={ClipboardList} title="Не удалось загрузить тесты" text={describeError(tests.error)} action={<button className="btn btn-secondary btn-sm" onClick={() => tests.refetch()}>Повторить</button>} />
            </div>
          ) : list.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={ClipboardList}
                title={filterLabel ? `Нет тестов: ${filterLabel}` : 'Тестов пока нет'}
                text={filterLabel ? 'По этой теме тест ещё не добавлен на сервер.' : 'Добавьте тесты в базу (data.sql) — они появятся здесь.'}
                action={filterLabel ? <button className="btn btn-secondary btn-sm" onClick={() => setParam({ topic: null, discipline: null })}>Показать все тесты</button> : undefined}
              />
            </div>
          ) : (
            <div className="grid grid-3">
              {list.map((t) => {
                const meta = topicMeta(t.topic);
                const last = latest.get(t.id);
                const run = running(t.id);
                const Icon = meta.icon;
                return (
                  <article key={t.id} className="card test-card">
                    <div className="row" style={{ alignItems: 'flex-start' }}>
                      <span className={`tile tone-${meta.tone}`}>
                        <Icon />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <h2>{t.title}</h2>
                        <span className="muted small">
                          {[disciplineOfTopic(t.topic)?.title, meta.label !== t.title ? meta.label : null].filter(Boolean).join(' · ') || meta.label}
                        </span>
                      </div>
                    </div>
                    <div className="row wrap" style={{ gap: 6 }}>
                      <span className="chip">
                        <Clock /> {fmtMinutes(t.time_limit_s)}
                      </span>
                      {t.strict_mode && (
                        <span className="chip">
                          <ShieldCheck /> Строгий режим
                        </span>
                      )}
                    </div>
                    <div className="test-last">
                      {last ? (
                        <>
                          <span className="muted small">Последняя попытка · {fmtDate(last.startedAt)}</span>
                          <Badge tone={OUTCOME_META[outcome(last, threshold)].tone}>
                            {OUTCOME_META[outcome(last, threshold)].label}
                            {last.status === 'SUBMITTED' && ` · ${attemptPct(last)}/100`}
                          </Badge>
                        </>
                      ) : (
                        <span className="muted small">Ещё не проходили</span>
                      )}
                    </div>
                    {run ? (
                      <button className="btn btn-soft btn-block" onClick={() => navigate(`/tests/attempt/${run.attemptId}`)}>
                        <Play /> Вернуться к попытке
                      </button>
                    ) : (
                      <button
                        className="btn btn-primary btn-block"
                        onClick={() => {
                          setAgree(false);
                          setSelected(t);
                        }}
                      >
                        {last ? <RotateCcw /> : <Play />} {last ? 'Пройти снова' : 'Начать тест'}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <AttemptsTable />
      )}

      <Modal
        open={!!selected}
        onClose={() => !start.isPending && setSelected(null)}
        icon={
          <span className="tile tone-primary">
            <ShieldCheck />
          </span>
        }
        title={selected ? `Начать «${selected.title}»?` : ''}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setSelected(null)} disabled={start.isPending}>
              Отмена
            </button>
            <button className="btn btn-primary" disabled={!agree || start.isPending} onClick={() => selected && start.mutate(selected, { onSettled: () => setSelected(null) })}>
              {start.isPending ? <LoaderCircle className="spin" /> : <Play />} Начать
            </button>
          </>
        }
      >
        {selected && (
          <>
            <p>
              На тест отводится <b>{fmtMinutes(selected.time_limit_s)}</b>. Таймер идёт на сервере: когда время выйдет, ответы отправятся автоматически.
            </p>
            {selected.strict_mode && (
              <ul className="modal-list">
                <li>Не закрывайте и не перезагружайте вкладку — попытка сразу аннулируется.</li>
                <li>Не переключайтесь на другие вкладки: третье переключение аннулирует попытку.</li>
                <li>Уйти на другую страницу сайта во время теста тоже нельзя.</li>
              </ul>
            )}
            <label className="checkbox">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-autofocus />
              <span>Я понимаю правила и готов начать</span>
            </label>
          </>
        )}
      </Modal>
    </div>
  );
}

export function AttemptsTable({ filter = 'all' }: { filter?: string }) {
  const attempts = useModeAttempts();
  const threshold = useApp((s) => s.settings.passThreshold);
  const navigate = useNavigate();
  const rows = sortedAttempts(attempts).filter((a) => {
    const o = outcome(a, threshold);
    if (filter === 'passed') return o === 'passed';
    if (filter === 'failed') return o === 'failed' || o === 'expired';
    if (filter === 'annulled') return o === 'annulled';
    return true;
  });

  if (!rows.length) {
    return (
      <div className="card">
        <EmptyState
          icon={ClipboardList}
          title={filter === 'all' ? 'Попыток пока нет' : 'Нет попыток с таким статусом'}
          text="Здесь будут все ваши попытки с баллами и статусом."
          action={
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/tests')}>
              К тестам
            </button>
          }
        />
      </div>
    );
  }

  return (
    <section className="card">
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Тест</th>
              <th>Дата</th>
              <th>Баллы</th>
              <th>Результат</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const o = outcome(a, threshold);
              const meta = topicMeta(a.topic);
              const Icon = meta.icon;
              return (
                <tr key={a.attemptId} className="clickable" onClick={() => navigate(`/tests/attempt/${a.attemptId}`)}>
                  <td>
                    <span className="row">
                      <span className={`tile sm tone-${meta.tone}`}>
                        <Icon />
                      </span>
                      <span>
                        <strong>{a.title}</strong>
                        <br />
                        <small className="muted">{meta.label}</small>
                      </span>
                    </span>
                  </td>
                  <td className="muted">{fmtDate(a.startedAt)}</td>
                  <td className="num">{a.status === 'SUBMITTED' ? `${a.score} из ${a.maxScore}` : '—'}</td>
                  <td className="num">{a.status === 'SUBMITTED' ? `${attemptPct(a)}/100` : '—'}</td>
                  <td>
                    <Badge tone={OUTCOME_META[o].tone}>{OUTCOME_META[o].label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
