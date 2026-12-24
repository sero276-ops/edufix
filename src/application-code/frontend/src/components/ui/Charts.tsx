import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/* ---------- Donut: одна величина, число по центру ---------- */
export function Donut({
  value,
  label,
  tone,
  tooltip,
  size = 176,
}: {
  value: number;
  label: string;
  tone: 'red' | 'orange' | 'green';
  tooltip?: ReactNode;
  size?: number;
}) {
  const [hover, setHover] = useState(false);
  const stroke = 18;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      className="donut"
      style={{ width: size, height: size }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      role="img"
      aria-label={`${label}: ${v}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-hover)" strokeWidth={stroke} />
        {v > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`var(--${tone})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${(v / 100) * c} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: 'stroke-dasharray 0.6s ease' }}
          />
        )}
      </svg>
      <div className="donut-center">
        <strong>{v}%</strong>
        <span>{label}</span>
      </div>
      {hover && tooltip && (
        <div className="tooltip" style={{ left: '50%', top: 8 }}>
          {tooltip}
        </div>
      )}
    </div>
  );
}

/* ---------- Горизонтальные полосы по темам ---------- */
export interface BarRow {
  key: string;
  label: string;
  value: number;
  tone: 'red' | 'orange' | 'green' | 'blue';
  tooltip?: ReactNode;
  onClick?: () => void;
}

export function BarList({ rows }: { rows: BarRow[] }) {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="barlist">
      {rows.map((r) => {
        const Tag = r.onClick ? 'button' : 'div';
        return (
          <Tag
            key={r.key}
            className="barlist-row"
            onClick={r.onClick}
            onMouseEnter={() => setHover(r.key)}
            onMouseLeave={() => setHover(null)}
            type={r.onClick ? 'button' : undefined}
          >
            <span className="barlist-label">{r.label}</span>
            <span className={`bar ${r.tone}`}>
              <i style={{ width: `${Math.max(2, r.value)}%` }} />
            </span>
            <span className="barlist-value num">{r.value}%</span>
            {hover === r.key && r.tooltip && (
              <span className="tooltip" style={{ left: '55%', top: 0 }}>
                {r.tooltip}
              </span>
            )}
          </Tag>
        );
      })}
    </div>
  );
}

/* ---------- Столбцы результатов с линией проходного балла ---------- */
export interface ScorePoint {
  key: string;
  label: string;
  value: number;
  sub: string;
  onClick?: () => void;
}

export function ScoreChart({ points, threshold, height = 220 }: { points: ScorePoint[]; threshold: number; height?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const padL = 36;
  const padR = 8;
  const padT = 12;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const n = Math.max(points.length, 1);
  const slot = plotW / n;
  const barW = Math.min(44, Math.max(10, slot * 0.56));
  const y = (v: number) => padT + plotH - (v / 100) * plotH;
  const ticks = [0, 25, 50, 75, 100];
  const showEvery = Math.ceil(n / Math.max(1, Math.floor(plotW / 70)));

  return (
    <div className="scorechart" ref={wrap}>
      <svg width={width} height={height} role="img" aria-label="Результаты тестов в процентах по попыткам">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeDasharray={t === 0 ? undefined : '2 4'} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-3)">
              {t}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const cx = padL + slot * i + slot / 2;
          const top = y(p.value);
          const h = Math.max(2, padT + plotH - top);
          const r = Math.min(4, barW / 2, h);
          const x = cx - barW / 2;
          const yb = padT + plotH;
          // скругление только у верхнего конца, низ прилегает к оси
          const d = `M${x},${yb} V${yb - h + r} Q${x},${yb - h} ${x + r},${yb - h} H${x + barW - r} Q${x + barW},${yb - h} ${x + barW},${yb - h + r} V${yb} Z`;
          return (
            <g key={p.key}>
              <path d={d} fill="var(--primary)" opacity={hover === null || hover === i ? 1 : 0.45} />
              {i % showEvery === 0 && (
                <text x={cx} y={height - 10} textAnchor="middle" fontSize="11" fill="var(--text-3)">
                  {p.label}
                </text>
              )}
              <rect
                x={padL + slot * i}
                y={padT}
                width={slot}
                height={plotH}
                fill="transparent"
                style={{ cursor: p.onClick ? 'pointer' : 'default' }}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={p.onClick}
              />
            </g>
          );
        })}
        <line x1={padL} x2={width - padR} y1={y(threshold)} y2={y(threshold)} stroke="var(--text-2)" strokeWidth="1.5" strokeDasharray="6 4" />
        <text x={width - padR} y={y(threshold) - 6} textAnchor="end" fontSize="11" fill="var(--text-2)" fontWeight="600">
          Проходной балл {threshold}%
        </text>
      </svg>
      {hover !== null && points[hover] && (
        <div className="tooltip" style={{ left: padL + slot * hover + slot / 2, top: y(points[hover].value) }}>
          <b>{points[hover].value}/100</b> · {points[hover].sub}
        </div>
      )}
    </div>
  );
}
