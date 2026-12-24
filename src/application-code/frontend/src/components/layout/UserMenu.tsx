import { ChartNoAxesColumn, Moon, Server, Settings, Sun } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useClickOutside } from '../../hooks/useClickOutside';
import { initials, useApp } from '../../store/app';
import { useResolvedTheme } from '../../hooks/useTheme';

export function UserMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const navigate = useNavigate();
  const resolved = useResolvedTheme();
  useClickOutside(ref, () => setOpen(false), open);

  const go = (to: string) => {
    navigate(to);
    setOpen(false);
  };
  const fullName = [settings.firstName, settings.lastName].filter(Boolean).join(' ') || 'Студент';

  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="avatar" onClick={() => setOpen((o) => !o)} aria-label="Меню профиля" aria-expanded={open}>
        {initials(settings.firstName, settings.lastName)}
      </button>
      {open && (
        <div className="popover" style={{ minWidth: 250 }}>
          <div className="popover-head" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
            <span>{fullName}</span>
            <span className="muted small" style={{ fontWeight: 500 }}>
              {settings.apiMode === 'mock' ? 'Демо-режим · данные в браузере' : `Сервер · ${settings.apiBase}`}
            </span>
          </div>
          <div className="menu-sep" />
          <button className="menu-item" onClick={() => go('/settings')}>
            <Settings /> Профиль и настройки
          </button>
          <button className="menu-item" onClick={() => go('/progress')}>
            <ChartNoAxesColumn /> Мой прогресс
          </button>
          <button className="menu-item" onClick={() => go('/settings#connection')}>
            <Server /> Подключение к серверу
          </button>
          <div className="menu-sep" />
          <button className="menu-item" onClick={() => update({ theme: resolved === 'dark' ? 'light' : 'dark' })}>
            {resolved === 'dark' ? <Sun /> : <Moon />}
            {resolved === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          </button>
        </div>
      )}
    </div>
  );
}
