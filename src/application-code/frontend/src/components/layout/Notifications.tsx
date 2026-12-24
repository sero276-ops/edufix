import { Bell, BellOff, CheckCheck, CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useClickOutside } from '../../hooks/useClickOutside';
import { fmtRelative } from '../../lib/format';
import { useApp } from '../../store/app';

const ICON = { success: CircleCheck, danger: CircleAlert, info: Info, warning: TriangleAlert };
const TONE = { success: 'green', danger: 'red', info: 'blue', warning: 'orange' };

export function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const items = useApp((s) => s.notifications);
  const markRead = useApp((s) => s.markRead);
  const clear = useApp((s) => s.clearNotifications);
  const navigate = useNavigate();
  const unread = items.filter((n) => !n.read).length;

  useClickOutside(ref, () => setOpen(false), open);

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={`Уведомления${unread ? `: ${unread} новых` : ''}`} aria-expanded={open}>
        <Bell />
        {unread > 0 && <span className="count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="popover notif-pop">
          <div className="popover-head">
            <span>Уведомления</span>
            {items.length > 0 && (
              <div className="row" style={{ gap: 4 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => markRead()} disabled={!unread} title="Отметить все прочитанными">
                  <CheckCheck /> Прочитать все
                </button>
              </div>
            )}
          </div>
          {items.length === 0 ? (
            <div className="empty small">
              <BellOff size={22} />
              Новых уведомлений нет
            </div>
          ) : (
            <div className="notif-list">
              {items.map((n) => {
                const Icon = ICON[n.kind];
                return (
                  <button
                    key={n.id}
                    className={`notif${n.read ? '' : ' unread'}`}
                    onClick={() => {
                      markRead(n.id);
                      if (n.to) navigate(n.to);
                      setOpen(false);
                    }}
                  >
                    <span className={`tile sm tone-${TONE[n.kind]}`}>
                      <Icon />
                    </span>
                    <span className="notif-body">
                      <strong>{n.title}</strong>
                      {n.text && <span>{n.text}</span>}
                      <small>{fmtRelative(n.createdAt)}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {items.length > 0 && (
            <>
              <div className="menu-sep" />
              <button className="menu-item" onClick={() => clear()} style={{ justifyContent: 'center', color: 'var(--text-3)' }}>
                Очистить список
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
