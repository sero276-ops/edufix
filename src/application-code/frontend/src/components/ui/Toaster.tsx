import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { create } from 'zustand';

type Kind = 'success' | 'danger' | 'info' | 'warning';
interface Toast {
  id: number;
  kind: Kind;
  text: string;
}

const useToasts = create<{ items: Toast[]; push(kind: Kind, text: string): void; dismiss(id: number): void }>((set) => ({
  items: [],
  push: (kind, text) => {
    const id = Date.now() + Math.random();
    set((s) => ({ items: [...s.items.slice(-3), { id, kind, text }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((t) => t.id !== id) })), kind === 'danger' ? 7000 : 4000);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (t: string) => useToasts.getState().push('success', t),
  error: (t: string) => useToasts.getState().push('danger', t),
  info: (t: string) => useToasts.getState().push('info', t),
  warning: (t: string) => useToasts.getState().push('warning', t),
};

const ICONS = { success: CircleCheck, danger: CircleAlert, info: Info, warning: TriangleAlert };

export function Toaster() {
  const { items, dismiss } = useToasts();
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => {
        const Icon = ICONS[t.kind];
        return (
          <div key={t.id} className={`toast ${t.kind}`} role="status">
            <Icon />
            <span>{t.text}</span>
            <button className="toast-close" onClick={() => dismiss(t.id)} aria-label="Закрыть">
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
