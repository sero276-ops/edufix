import { Camera, Check, History, ImageUp, LoaderCircle, PenLine, RotateCcw, ScanText, Type, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { api, describeError } from '../../api';
import { Tex, isValidTex } from '../../components/ui/Tex';
import { toast } from '../../components/ui/Toaster';
import { usePageTitle } from '../../hooks/usePageTitle';
import { saveProblem, useRecognize } from '../../hooks/useProblems';
import { fmtRelative } from '../../lib/format';
import { encodeImageFile, type EncodedImage } from '../../lib/image';
import { TOPICS, TOPIC_IDS, guessTopic, topicMeta } from '../../lib/topics';
import { useApp, useModeProblems } from '../../store/app';
import { DrawCanvas, type DrawCanvasHandle } from './DrawCanvas';
import { TutorPanel } from './TutorPanel';

type Tab = 'draw' | 'text' | 'photo';

const TEXT_EXAMPLES = ['2x + 5 = 17', 'x^2 - 5x + 6 = 0', "f(x) = x^3 - 2x,\\; f'(x) = ?", '\\int_0^2 2x\\,dx'];

export function Assistant() {
  usePageTitle('ИИ-ассистент');
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'draw';
  const problemId = params.get('problem');
  const confirming = params.get('confirm') === '1';

  const setQuery = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: patch.problem === undefined });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>ИИ-ассистент</h1>
          <p>Нарисуйте задачу — ИИ превратит её в аккуратную формулу и поможет решить по шагам.</p>
        </div>
      </div>

      <div className="assistant-grid">
        <div className="stack loose" style={{ minWidth: 0 }}>
          {confirming && problemId ? (
            <ConfirmCard problemId={problemId} onDone={(id) => setQuery({ problem: id, confirm: null })} onRedo={() => setQuery({ problem: null, confirm: null })} />
          ) : null}
          <section className="card" hidden={confirming && !!problemId}>
            <div className="card-head">
              <div className="tabs" role="tablist">
                <TabBtn id="draw" active={tab} icon={PenLine} label="Нарисовать" onClick={() => setQuery({ tab: 'draw' })} />
                <TabBtn id="photo" active={tab} icon={Camera} label="Фото" onClick={() => setQuery({ tab: 'photo' })} />
                <TabBtn id="text" active={tab} icon={Type} label="Текстом" onClick={() => setQuery({ tab: 'text' })} />
              </div>
            </div>
            <div hidden={tab !== 'draw'}>
              <DrawPane onRecognized={(id) => setQuery({ problem: id, confirm: '1' })} />
            </div>
            {tab === 'photo' && <PhotoPane onRecognized={(id) => setQuery({ problem: id, confirm: '1' })} />}
            {tab === 'text' && <TextPane onCreated={(id) => setQuery({ problem: id, confirm: null })} />}
          </section>
          <ProblemHistory activeId={problemId} onOpen={(id) => setQuery({ problem: id, confirm: null })} />
        </div>

        <div className="assistant-right">
          <TutorPanel problemId={confirming ? null : problemId} onNew={() => setQuery({ problem: null, confirm: null })} />
        </div>
      </div>
    </div>
  );
}

function TabBtn({ id, active, icon: Icon, label, onClick }: { id: Tab; active: Tab; icon: typeof PenLine; label: string; onClick: () => void }) {
  return (
    <button role="tab" aria-selected={active === id} className={`tab${active === id ? ' active' : ''}`} onClick={onClick}>
      <Icon /> {label}
    </button>
  );
}

function DrawPane({ onRecognized }: { onRecognized: (id: string) => void }) {
  const ref = useRef<DrawCanvasHandle>(null);
  const [empty, setEmpty] = useState(true);
  const recognize = useRecognize('canvas');

  const run = () => {
    let img: EncodedImage;
    try {
      img = ref.current!.exportImage();
    } catch (e) {
      toast.error((e as Error).message);
      return;
    }
    recognize.mutate({ base64: img.base64, mimeType: img.mimeType }, { onSuccess: (p) => onRecognized(p.id) });
  };

  return (
    <div className="stack">
      <DrawCanvas ref={ref} onChange={setEmpty} disabled={recognize.isPending} />
      {recognize.isError && <InlineError text={describeError(recognize.error, 'recognize')} />}
      <div className="row between wrap">
        <span className="muted small">Рисунок уходит на сервер как PNG до 1 МБ и распознаётся Gemini.</span>
        <button className="btn btn-primary" onClick={run} disabled={empty || recognize.isPending}>
          {recognize.isPending ? <LoaderCircle className="spin" /> : <ScanText />}
          {recognize.isPending ? 'Распознаю…' : 'Распознать'}
        </button>
      </div>
    </div>
  );
}

function PhotoPane({ onRecognized }: { onRecognized: (id: string) => void }) {
  const [img, setImg] = useState<EncodedImage | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const recognize = useRecognize('photo');

  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImg(await encodeImageFile(file));
      recognize.reset();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="stack">
      {img ? (
        <div className="photo-preview">
          <img src={img.dataUrl} alt="Фото задачи" />
          <button className="icon-btn photo-remove" onClick={() => setImg(null)} aria-label="Убрать фото">
            <X />
          </button>
        </div>
      ) : (
        <button
          className={`dropzone${drag ? ' drag' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files[0]);
          }}
        >
          <ImageUp size={32} />
          <strong>Перетащите фото задачи или нажмите, чтобы выбрать</strong>
          <span className="muted small">PNG, JPEG или WebP. Большие снимки ужмём до 1 МБ автоматически.</span>
        </button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" capture="environment" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {recognize.isError && <InlineError text={describeError(recognize.error, 'recognize')} />}
      <div className="row between wrap">
        <span className="muted small">{img ? `${fmtBytes(img.bytes)} · ${img.mimeType}` : 'Можно сфотографировать задачу из учебника или тетради.'}</span>
        <button className="btn btn-primary" disabled={!img || recognize.isPending} onClick={() => img && recognize.mutate({ base64: img.base64, mimeType: img.mimeType }, { onSuccess: (p) => onRecognized(p.id) })}>
          {recognize.isPending ? <LoaderCircle className="spin" /> : <ScanText />}
          {recognize.isPending ? 'Распознаю…' : 'Распознать'}
        </button>
      </div>
    </div>
  );
}

const fmtBytes = (bytes: number) => (bytes > 1024 * 100 ? `${(bytes / 1024 / 1024).toFixed(2)} МБ` : `${Math.round(bytes / 1024)} КБ`);

function TopicSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Тема задачи">
      {[...TOPIC_IDS, 'other'].map((id) => (
        <option key={id} value={id}>
          {TOPICS[id].label}
        </option>
      ))}
    </select>
  );
}

function TextPane({ onCreated }: { onCreated: (id: string) => void }) {
  const [text, setText] = useState('');
  const [topic, setTopic] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const auto = useMemo(() => guessTopic(text), [text]);
  const valid = text.trim() && isValidTex(text);

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const p = await api().createProblem(text.trim(), topic ?? auto);
      saveProblem({ ...p, source: 'text' });
      setText('');
      setTopic(null);
      onCreated(p.id);
    } catch (e) {
      toast.error(describeError(e, 'problem'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor="problem-text">Задача (обычный текст или LaTeX)</label>
        <textarea
          id="problem-text"
          className="textarea mono"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Например: 3(x - 2) = 2x + 1   или   \int_0^1 x^2\,dx"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit();
          }}
        />
        <div className="row wrap" style={{ gap: 6 }}>
          {TEXT_EXAMPLES.map((ex) => (
            <button key={ex} className="chip" onClick={() => setText(ex)}>
              <Tex tex={ex} />
            </button>
          ))}
        </div>
      </div>
      <div className="tex-preview">
        <span className="muted small">Предпросмотр</span>
        {text.trim() ? valid ? <Tex tex={text} display /> : <span className="muted">Формула не разобрана — проверьте скобки. Отправить можно и так.</span> : <span className="muted">Здесь появится формула</span>}
      </div>
      <div className="row wrap" style={{ gap: 10 }}>
        <div className="field" style={{ flex: '1 1 220px' }}>
          <label>Тема {topic === null && text.trim() && <span className="muted small">(определена автоматически)</span>}</label>
          <TopicSelect value={topic ?? auto} onChange={setTopic} />
        </div>
        <button className="btn btn-primary btn-lg" style={{ alignSelf: 'flex-end' }} disabled={!text.trim() || busy} onClick={submit}>
          {busy ? <LoaderCircle className="spin" /> : <Check />} Начать разбор
        </button>
      </div>
    </div>
  );
}

/** Шаг «Confirm» из пайплайна: проверить распознанную формулу и при необходимости поправить. */
function ConfirmCard({ problemId, onDone, onRedo }: { problemId: string; onDone: (id: string) => void; onRedo: () => void }) {
  const record = useApp((s) => s.problems.find((p) => p.id === problemId));
  const removeProblem = useApp((s) => s.removeProblem);
  const [latex, setLatex] = useState(record?.latex ?? '');
  const [topic, setTopic] = useState(record?.topic && TOPICS[record.topic] ? record.topic : 'other');
  const [busy, setBusy] = useState(false);

  if (!record) return null;
  const edited = latex.trim() !== record.latex || topic !== record.topic;

  const confirm = async () => {
    if (!edited) return onDone(record.id);
    setBusy(true);
    try {
      const p = await api().createProblem(latex.trim(), topic);
      saveProblem({ ...p, source: record.source });
      removeProblem(record.id);
      onDone(p.id);
    } catch (e) {
      toast.error(describeError(e, 'problem'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card confirm-card">
      <div className="card-head">
        <h2 className="card-title">
          <ScanText /> Проверьте распознанную задачу
        </h2>
      </div>
      <div className="tex-preview big">{latex.trim() ? <Tex tex={latex} display /> : <span className="muted">Пусто</span>}</div>
      <div className="field">
        <label htmlFor="confirm-latex">LaTeX — поправьте, если ИИ ошибся</label>
        <input id="confirm-latex" className="input mono" value={latex} onChange={(e) => setLatex(e.target.value)} />
      </div>
      <div className="field">
        <label>Тема</label>
        <TopicSelect value={topic} onChange={setTopic} />
      </div>
      <div className="row wrap" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
        <button
          className="btn btn-secondary"
          onClick={() => {
            removeProblem(record.id);
            onRedo();
          }}
        >
          <RotateCcw /> Перерисовать
        </button>
        <button className="btn btn-primary" onClick={confirm} disabled={!latex.trim() || busy}>
          {busy ? <LoaderCircle className="spin" /> : <Check />} Всё верно — к разбору
        </button>
      </div>
    </section>
  );
}

function ProblemHistory({ activeId, onOpen }: { activeId: string | null; onOpen: (id: string) => void }) {
  const problems = useModeProblems();
  const removeProblem = useApp((s) => s.removeProblem);
  const [all, setAll] = useState(false);
  if (!problems.length) return null;
  const list = all ? problems : problems.slice(0, 5);
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">
          <History /> Мои задачи
        </h2>
        <span className="muted small">{problems.length}</span>
      </div>
      <div className="history-list">
        {list.map((p) => (
          <div key={p.id} className={`history-item${p.id === activeId ? ' active' : ''}`}>
            <button className="history-open" onClick={() => onOpen(p.id)}>
              <span className="history-tex">
                <Tex tex={p.latex} />
              </span>
              <span className="muted small">
                {topicMeta(p.topic).label} · {fmtRelative(p.createdAt)}
                {p.hints.length > 0 && ` · подсказок: ${p.hints.length}`}
              </span>
            </button>
            <button className="icon-btn" onClick={() => removeProblem(p.id)} aria-label="Убрать из истории" title="Убрать из истории">
              <X />
            </button>
          </div>
        ))}
      </div>
      {problems.length > 5 && (
        <button className="btn btn-ghost btn-sm btn-block" onClick={() => setAll((a) => !a)} style={{ marginTop: 8 }}>
          {all ? 'Свернуть' : `Показать все (${problems.length})`}
        </button>
      )}
    </section>
  );
}

function InlineError({ text }: { text: string }) {
  return (
    <div className="alert danger">
      <X />
      <div className="alert-body">{text}</div>
    </div>
  );
}
