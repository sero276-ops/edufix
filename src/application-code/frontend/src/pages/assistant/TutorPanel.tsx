import { useMutation, useQuery } from '@tanstack/react-query';
import { Footprints, Lightbulb, ListChecks, LoaderCircle, Lock, Plus, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, describeError, isApiError, type HintDto } from '../../api';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Tex } from '../../components/ui/Tex';
import { Modal } from '../../components/ui/Modal';
import { RichText } from '../../components/ui/RichText';
import { topicMeta } from '../../lib/topics';
import { useApp, useMode } from '../../store/app';

const LEVELS = [
  { level: 1 as const, title: 'Подсказка', desc: 'Наводящий вопрос без решения', icon: Lightbulb, tone: 'orange' },
  { level: 2 as const, title: 'Следующий шаг', desc: 'Один шаг решения без ответа', icon: Footprints, tone: 'blue' },
  { level: 3 as const, title: 'Полное решение', desc: 'Все шаги с объяснением', icon: ListChecks, tone: 'violet' },
];

export function TutorPanel({ problemId, onNew }: { problemId: string | null; onNew: () => void }) {
  const mode = useMode();
  const record = useApp((s) => s.problems.find((p) => p.id === problemId));
  const addProblem = useApp((s) => s.addProblem);
  const addHint = useApp((s) => s.addHint);
  const updateSettings = useApp((s) => s.updateSettings);
  const [confirmFull, setConfirmFull] = useState(false);
  const listEnd = useRef<HTMLDivElement>(null);

  // Задачу открыли по ссылке, а в локальной истории её нет — берём с сервера.
  const remote = useQuery({
    queryKey: [mode, 'problem', problemId],
    queryFn: () => api().getProblem(problemId!),
    enabled: !!problemId && !record,
    retry: 0,
  });
  useEffect(() => {
    if (remote.data && !record) {
      addProblem({ id: remote.data.id, latex: remote.data.latex, topic: remote.data.topic, source: 'text', createdAt: Date.now(), hints: [], mode });
    }
  }, [remote.data, record, addProblem, mode]);

  const hint = useMutation({
    mutationFn: (level: 1 | 2 | 3) => api().hint(problemId!, level),
    onSuccess: (h: HintDto) => addHint(problemId!, h),
  });

  useEffect(() => {
    hint.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemId]);

  useEffect(() => {
    if (hint.isPending || record?.hints.length) listEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [hint.isPending, record?.hints.length]);

  if (!problemId) {
    return (
      <section className="card tutor">
        <EmptyState
          icon={Sparkles}
          title="Здесь появится разбор задачи"
          text="Нарисуйте задачу, загрузите фото или введите её текстом. Репетитор идёт от простого к сложному:"
        />
        <div className="level-steps">
          {LEVELS.map((l) => {
            const Icon = l.icon;
            return (
              <div key={l.level} className="level-step">
                <span className={`tile sm tone-${l.tone}`}>
                  <Icon />
                </span>
                <div>
                  <strong>
                    {l.level}. {l.title}
                  </strong>
                  <span className="muted small">{l.desc}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (!record) {
    return (
      <section className="card tutor">
        {remote.isError ? (
          <EmptyState icon={ShieldAlert} title="Задача не найдена" text={describeError(remote.error, 'problem')} action={<button className="btn btn-primary btn-sm" onClick={onNew}>Новая задача</button>} />
        ) : (
          <div className="stack">
            <div className="skeleton" style={{ height: 24, width: '40%' }} />
            <div className="skeleton" style={{ height: 60 }} />
          </div>
        )}
      </section>
    );
  }

  const used = (lvl: number) => record.hints.some((h) => h.level === lvl);
  const unlocked = (lvl: number) => lvl === 1 || used(lvl - 1) || used(lvl);
  const meta = topicMeta(record.topic);
  const ask = (lvl: 1 | 2 | 3) => (lvl === 3 && !used(3) ? setConfirmFull(true) : hint.mutate(lvl));

  return (
    <section className="card tutor">
      <div className="card-head">
        <h2 className="card-title">
          <Sparkles /> Разбор задачи
        </h2>
        <button className="btn btn-ghost btn-sm" onClick={onNew}>
          <Plus /> Новая задача
        </button>
      </div>

      <div className="problem-box">
        <div className="row wrap" style={{ gap: 8 }}>
          <Badge tone={meta.tone}>{meta.label}</Badge>
          <span className="muted small">{record.source === 'canvas' ? 'нарисована от руки' : record.source === 'photo' ? 'распознана с фото' : 'введена текстом'}</span>
        </div>
        <div className="problem-tex">
          <Tex tex={record.latex} display />
        </div>
      </div>

      <div className="hint-list">
        {record.hints.length === 0 && !hint.isPending && (
          <p className="muted" style={{ textAlign: 'center', padding: '8px 0' }}>
            Попробуйте решить сами. Застряли? Начните с подсказки.
          </p>
        )}
        {record.hints.map((h, i) => {
          const L = LEVELS[h.level - 1];
          const Icon = L.icon;
          return (
            <article key={i} className="hint-card">
              <header>
                <span className={`tile sm tone-${L.tone}`}>
                  <Icon />
                </span>
                <strong>{L.title}</strong>
                {h.verified ? (
                  <Badge tone="green" title="Ответ совпал с проверкой SymPy">
                    <ShieldCheck /> Проверено SymPy
                  </Badge>
                ) : (
                  <Badge tone="gray" title="Проверка SymPy на сервере ещё не подключена — сверяйте ответ сами">
                    <ShieldAlert /> Не проверено
                  </Badge>
                )}
              </header>
              <RichText>{h.content}</RichText>
            </article>
          );
        })}
        {hint.isPending && (
          <article className="hint-card thinking">
            <header>
              <LoaderCircle className="spin" size={18} />
              <strong>Репетитор думает…</strong>
            </header>
            <div className="skeleton" style={{ height: 12, width: '90%' }} />
            <div className="skeleton" style={{ height: 12, width: '70%' }} />
          </article>
        )}
        {hint.isError && (
          <div className="alert danger">
            <ShieldAlert />
            <div className="alert-body">
              <strong>Не удалось получить ответ</strong>
              <p>{describeError(hint.error, 'ai')}</p>
            </div>
            <div className="alert-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => hint.mutate(hint.variables!)}>
                Повторить
              </button>
              {isApiError(hint.error, 503) && mode === 'live' && (
                <button className="btn btn-primary btn-sm" onClick={() => updateSettings({ apiMode: 'mock' })}>
                  Демо-режим
                </button>
              )}
            </div>
          </div>
        )}
        <div ref={listEnd} />
      </div>

      <div className="level-buttons">
        {LEVELS.map((l) => {
          const Icon = l.icon;
          const open = unlocked(l.level);
          return (
            <button
              key={l.level}
              className={`level-btn tone-border-${l.tone}`}
              disabled={!open || hint.isPending}
              onClick={() => ask(l.level)}
              title={open ? l.desc : `Сначала откройте «${LEVELS[l.level - 2].title}»`}
            >
              <span className={`tile sm tone-${l.tone}`}>{open ? <Icon /> : <Lock />}</span>
              <span>
                <strong>{used(l.level) && l.level < 3 ? `Ещё ${l.title.toLowerCase()}` : l.title}</strong>
                <small>{open ? l.desc : 'Откроется после предыдущего уровня'}</small>
              </span>
            </button>
          );
        })}
      </div>

      <Modal
        open={confirmFull}
        onClose={() => setConfirmFull(false)}
        icon={
          <span className="tile tone-violet">
            <ListChecks />
          </span>
        }
        title="Показать полное решение?"
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setConfirmFull(false)}>
              Попробую сам
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setConfirmFull(false);
                hint.mutate(3);
              }}
            >
              Показать решение
            </button>
          </>
        }
      >
        Полное решение засчитывается в прогрессе как использованная подсказка третьего уровня. Лучше всего — сначала попробовать
        довести задачу до конца самостоятельно.
      </Modal>
    </section>
  );
}
