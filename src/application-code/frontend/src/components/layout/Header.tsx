import { FlaskConical, Menu } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useMode } from '../../store/app';
import { Notifications } from './Notifications';
import { SearchBox } from './SearchBox';
import { UserMenu } from './UserMenu';

export function Header({ onMenu }: { onMenu: () => void }) {
  const mode = useMode();
  const navigate = useNavigate();
  return (
    <header className="header">
      <button className="icon-btn" onClick={onMenu} aria-label="Свернуть или развернуть меню">
        <Menu />
      </button>
      <div className="header-spacer" />
      {mode === 'mock' && (
        <button className="demo-pill" onClick={() => navigate('/settings#connection')} title="Данные хранятся в браузере. Нажмите, чтобы подключить сервер.">
          <FlaskConical size={14} />
          <span>Демо-режим</span>
        </button>
      )}
      <SearchBox />
      <Notifications />
      <UserMenu />
    </header>
  );
}
