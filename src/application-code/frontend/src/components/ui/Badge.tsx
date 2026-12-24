import type { ReactNode } from 'react';
import type { Tone } from '../../lib/topics';

export function Badge({ tone, children, title }: { tone: Tone; children: ReactNode; title?: string }) {
  return (
    <span className={`badge tone-${tone}`} title={title}>
      {children}
    </span>
  );
}

export function Bar({ value, tone, thin, label }: { value: number; tone?: 'red' | 'orange' | 'green' | 'blue'; thin?: boolean; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      className={['bar', tone, thin && 'thin'].filter(Boolean).join(' ')}
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <i style={{ width: `${v}%` }} />
    </div>
  );
}
