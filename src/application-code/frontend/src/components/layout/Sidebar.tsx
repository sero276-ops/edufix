import { GraduationCap } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router';
import { usePing } from '../../hooks/queries';
import { useMode, useModeAttempts } from '../../store/app';
import { NAV } from './nav';

export function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const mode = useMode();
  const ping = usePing();
  const navigate = useNavigate();
  const running = useModeAttempts().filter((a) => a.status === 'IN_PROGRESS').length;

  const status =
    mode === 'mock'
      ? { cls: 'demo', text: 'Демо-режим' }
      : ping.isError
        ? { cls: 'bad', text: 'Сервер недоступен' }
        : ping.isSuccess
          ? { cls: 'ok', text: 'Сервер подключён' }
          : { cls: '', text: 'Подключение…' };

  return (
    <aside className="sidebar" aria-label="Основная навигация">
      <NavLink to="/dashboard" className="brand" onClick={onNavigate}>
        <GraduationCap className="brand-logo" strokeWidth={2.2} />
        <span className="brand-name">EduFix</span>
      </NavLink>
      <nav className="nav">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className="nav-link" onClick={onNavigate} title={label}>
            <Icon strokeWidth={1.8} />
            <span className="nav-label">{label}</span>
            {to === '/tests' && running > 0 && <span className="nav-badge" title="Незавершённые попытки">{running}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-foot">
        <button
          className="mode-chip"
          onClick={() => {
            navigate('/settings#connection');
            onNavigate();
          }}
          title="Настройки подключения"
        >
          <i className={`dot ${status.cls}`} />
          <span>{status.text}</span>
        </button>
      </div>
    </aside>
  );
}
