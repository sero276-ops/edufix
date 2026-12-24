import { Eraser, PenLine, Redo2, Trash2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { encodeCanvas, type EncodedImage } from '../../lib/image';

type Tool = 'pen' | 'eraser';
type Pt = [x: number, y: number, w: number];
interface Stroke {
  tool: Tool;
  points: Pt[];
}

export interface DrawCanvasHandle {
  exportImage(): EncodedImage;
  clear(): void;
}

const SIZES = [
  { id: 's', px: 2.5, label: 'Тонкое' },
  { id: 'm', px: 4, label: 'Среднее' },
  { id: 'l', px: 7, label: 'Толстое' },
];
const INK = '#1b2030';
const HEIGHT = 340;

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
  ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const p = s.points;
  if (p.length === 1) {
    ctx.beginPath();
    ctx.arc(p[0][0], p[0][1], p[0][2] / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = 1; i < p.length; i++) drawSegment(ctx, p[i - 1], p[i]);
}

function drawSegment(ctx: CanvasRenderingContext2D, a: Pt, b: Pt) {
  ctx.lineWidth = (a[2] + b[2]) / 2;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

export function DrawCanvas({ ref, onChange, disabled }: { ref?: Ref<DrawCanvasHandle>; onChange?: (empty: boolean) => void; disabled?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const redo = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const size = useRef({ w: 600, h: HEIGHT });
  const [tool, setTool] = useState<Tool>('pen');
  const [width, setWidth] = useState('m');
  const [, force] = useState(0);
  const rerender = () => force((n) => n + 1);

  const redraw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const s of strokes.current) drawStroke(ctx, s);
  }, []);

  const changed = useCallback(() => {
    redraw();
    rerender();
    onChange?.(strokes.current.length === 0);
  }, [redraw, onChange]);

  useLayoutEffect(() => {
    const el = wrap.current;
    const c = canvas.current;
    if (!el || !c) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      if (!w) return; // скрыт — не трогаем
      const dpr = window.devicePixelRatio || 1;
      size.current = { w, h: HEIGHT };
      c.width = Math.round(w * dpr);
      c.height = Math.round(HEIGHT * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${HEIGHT}px`;
      redraw();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [redraw]);

  const undo = useCallback(() => {
    const s = strokes.current.pop();
    if (s) {
      redo.current.push(s);
      changed();
    }
  }, [changed]);

  const redoFn = useCallback(() => {
    const s = redo.current.pop();
    if (s) {
      strokes.current.push(s);
      changed();
    }
  }, [changed]);

  const clear = useCallback(() => {
    if (!strokes.current.length) return;
    strokes.current = [];
    redo.current = [];
    changed();
  }, [changed]);

  useImperativeHandle(ref, () => ({
    exportImage: () => encodeCanvas(canvas.current!, size.current.w, size.current.h),
    clear,
  }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || !wrap.current?.offsetParent) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoFn();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoFn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redoFn]);

  const point = (e: PointerEvent | React.PointerEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    const base = SIZES.find((s) => s.id === width)!.px * (tool === 'eraser' ? 5 : 1);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? 0.45 + e.pressure * 1.1 : 1;
    return [e.clientX - r.left, e.clientY - r.top, base * pressure];
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    current.current = { tool, points: [point(e)] };
    const ctx = canvas.current!.getContext('2d')!;
    drawStroke(ctx, current.current);
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = current.current;
    if (!s) return;
    const ctx = canvas.current!.getContext('2d')!;
    ctx.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    for (const ev of events.length ? events : [e.nativeEvent]) {
      const p = point(ev);
      const last = s.points[s.points.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.8) continue;
      s.points.push(p);
      drawSegment(ctx, last, p);
    }
  };

  const onUp = () => {
    const s = current.current;
    if (!s) return;
    current.current = null;
    strokes.current.push(s);
    redo.current = [];
    rerender();
    onChange?.(false);
  };

  const empty = strokes.current.length === 0;

  return (
    <div className="draw">
      <div className="draw-toolbar" role="toolbar" aria-label="Инструменты рисования">
        <div className="seg">
          <button className={`seg-btn${tool === 'pen' ? ' active' : ''}`} onClick={() => setTool('pen')} aria-pressed={tool === 'pen'} title="Перо">
            <PenLine /> Перо
          </button>
          <button className={`seg-btn${tool === 'eraser' ? ' active' : ''}`} onClick={() => setTool('eraser')} aria-pressed={tool === 'eraser'} title="Ластик">
            <Eraser /> Ластик
          </button>
        </div>
        <div className="seg">
          {SIZES.map((s) => (
            <button key={s.id} className={`seg-btn dot-btn${width === s.id ? ' active' : ''}`} onClick={() => setWidth(s.id)} aria-pressed={width === s.id} title={s.label} aria-label={s.label}>
              <i style={{ width: s.px + 4, height: s.px + 4 }} />
            </button>
          ))}
        </div>
        <div className="seg" style={{ marginLeft: 'auto' }}>
          <button className="seg-btn" onClick={undo} disabled={empty} title="Отменить (Ctrl+Z)" aria-label="Отменить">
            <Undo2 />
          </button>
          <button className="seg-btn" onClick={redoFn} disabled={redo.current.length === 0} title="Повторить (Ctrl+Shift+Z)" aria-label="Повторить">
            <Redo2 />
          </button>
          <button className="seg-btn" onClick={clear} disabled={empty} title="Очистить" aria-label="Очистить холст">
            <Trash2 />
          </button>
        </div>
      </div>
      <div className={`draw-paper${tool === 'eraser' ? ' erasing' : ''}`} ref={wrap}>
        <canvas
          ref={canvas}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label="Холст для рукописной задачи"
        />
        {empty && <div className="draw-placeholder">Напишите задачу мышью, стилусом или пальцем — например, 2x + 5 = 17</div>}
      </div>
    </div>
  );
}
