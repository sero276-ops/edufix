import { useQueryClient } from '@tanstack/react-query';
import { ServerOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Outlet, useLocation, useMatch } from 'react-router';
import { api, isApiError } from '../../api';
import { usePing } from '../../hooks/queries';
import { useApplyTheme } from '../../hooks/useTheme';
import { useApp, useMode } from '../../store/app';
import { Toaster } from '../ui/Toaster';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

function ServerBanner() {
  const mode = useMode();
  const ping = usePing();
  const update = useApp((s) => s.updateSettings);
  const base = useApp((s) => s.settings.apiBase);
  if (mode !== 'live' || !ping.isError) return null;
  return (
    <div className="alert danger server-banner" role="alert">
      <ServerOff />
      <div className="alert-body">
        <strong>Нет связи с сервером</strong>
        {import.meta.env.DEV ? (
          <p>
            Запросы к <code>{base}</code> не проходят. Запустите бэкенд (<code>./mvnw spring-boot:run</code>, порт 8080) или включите
            демо-режим, чтобы посмотреть интерфейс без сервера.
          </p>
        ) : (
          <p>Проверьте интернет и повторите. В демо-режиме сайт работает без сервера, данные хранятся в браузере.</p>
        )}
      </div>
      <div className="alert-actions">
        <button className="btn btn-secondary btn-sm" onClick={() => ping.refetch()} disabled={ping.isFetching}>
          {ping.isFetching ? 'Проверяю…' : 'Повторить'}
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => update({ apiMode: 'mock' })}>
          Демо-режим
        </button>
      </div>
    </div>
  );
}

/** Подтягивает с сервера статусы незавершённых попыток (сервер мог их аннулировать). */
function useSyncAttempts() {
  const location = useLocation();
  const current = useMatch('/tests/attempt/:attemptId')?.params.attemptId;
  const mode = useMode();
  const qc = useQueryClient();

  useEffect(() => {
    const { attempts, updateAttempt, removeAttempt } = useApp.getState();
    const pending = attempts.filter((a) => a.mode === mode && a.status === 'IN_PROGRESS' && a.attemptId !== current);
    if (!pending.length) return;
    let cancelled = false;
    Promise.all(
      pending.map(async (a) => {
        try {
          const s = await api().getAttempt(a.attemptId);
          if (!cancelled && s.status !== 'IN_PROGRESS') {
            updateAttempt(a.attemptId, { status: s.status, score: s.score, finishedAt: Date.now(), annulReason: a.annulReason ?? 'connection' });
          }
        } catch (e) {
          if (!cancelled && isApiError(e, 404)) removeAttempt(a.attemptId);
        }
      }),
    ).then(() => {
      if (!cancelled) qc.invalidateQueries({ queryKey: [mode, 'errors-by-topic'] });
    });
    return () => {
      cancelled = true;
    };
  }, [location.pathname, current, mode, qc]);
}

export function AppLayout() {
  useApplyTheme();
  useSyncAttempts();
  const collapsed = useApp((s) => s.sidebarCollapsed);
  const toggle = useApp((s) => s.toggleSidebar);
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // переход по якорю (#results, #connection) после рендера страницы
    if (location.hash) {
      const t = setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      return () => clearTimeout(t);
    }
    window.scrollTo({ top: 0 });
  }, [location.pathname, location.hash]);

  const onMenu = () => {
    if (window.matchMedia('(max-width: 1024px)').matches) setDrawer((d) => !d);
    else toggle();
  };

  return (
    <div className={['app', collapsed && 'is-collapsed', drawer && 'drawer-open'].filter(Boolean).join(' ')}>
      <div className="sidebar-col">
        <Sidebar onNavigate={() => setDrawer(false)} />
      </div>
      <div className="scrim" onClick={() => setDrawer(false)} />
      <div className="main">
        <Header onMenu={onMenu} />
        <ServerBanner />
        <Outlet />
      </div>
      <Toaster />
    </div>
  );
}
