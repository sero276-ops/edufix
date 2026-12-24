import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleX, Download, FlaskConical, LoaderCircle, Monitor, Moon, Palette, Plug, RotateCcw, Server, Sun, Target, Trash2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { pingAt } from '../api/live';
import { resetMockDb } from '../api/mock';
import { describeError } from '../api';
import { Modal } from '../components/ui/Modal';
import { toast } from '../components/ui/Toaster';
import { usePageTitle } from '../hooks/usePageTitle';
import { defaultSettings, initials, useApp, type Theme } from '../store/app';

export function Settings() {
  usePageTitle('Настройки');
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const resetLocal = useApp((s) => s.resetLocalData);
  const qc = useQueryClient();
  const [base, setBase] = useState(settings.apiBase);
  const [token, setToken] = useState(settings.token);
  const [check, setCheck] = useState<{ state: 'idle' | 'busy' | 'ok' | 'bad'; text?: string }>({ state: 'idle' });
  const [confirm, setConfirm] = useState<null | 'progress' | 'demo'>(null);

  const testConnection = async () => {
    setCheck({ state: 'busy' });
    const t0 = performance.now();
    try {
      await pingAt(base, token);
      setCheck({ state: 'ok', text: `Сервер ответил за ${Math.round(performance.now() - t0)} мс` });
    } catch (e) {
      setCheck({ state: 'bad', text: describeError(e) });
    }
  };

  const saveConnection = () => {
    update({ apiBase: base.trim() || defaultSettings.apiBase, token: token.trim() });
    qc.invalidateQueries();
    toast.success('Настройки подключения сохранены');
  };

  const setMode = (apiMode: 'live' | 'mock') => {
    update({ apiMode });
    qc.invalidateQueries();
    toast.info(apiMode === 'mock' ? 'Включён демо-режим: данные хранятся в браузере' : 'Работаем с сервером');
  };

  const exportData = () => {
    const { attempts, problems, courses, settings: s } = useApp.getState();
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profile: { firstName: s.firstName, lastName: s.lastName }, attempts, problems, courses }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `edufix-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="page settings">
      <div className="page-head">
        <div>
          <h1>Настройки</h1>
          <p>Профиль, внешний вид и подключение к серверу.</p>
        </div>
      </div>

      <section className="card settings-section">
        <header>
          <UserRound />
          <div>
            <h2>Профиль</h2>
            <p className="muted small">Имя используется в приветствии и на аватаре.</p>
          </div>
        </header>
        <div className="settings-body">
          <div className="row" style={{ gap: 16 }}>
            <span className="avatar" style={{ width: 56, height: 56, fontSize: 18, cursor: 'default' }}>
              {initials(settings.firstName, settings.lastName)}
            </span>
            <div className="grid grid-2" style={{ flex: 1, gap: 12 }}>
              <div className="field">
                <label htmlFor="first">Имя</label>
                <input id="first" className="input" value={settings.firstName} onChange={(e) => update({ firstName: e.target.value })} maxLength={40} />
              </div>
              <div className="field">
                <label htmlFor="last">Фамилия</label>
                <input id="last" className="input" value={settings.lastName} onChange={(e) => update({ lastName: e.target.value })} maxLength={40} />
              </div>
            </div>
          </div>
          <p className="hint-text">Сохраняется автоматически и остаётся только в этом браузере: на сервер имя не отправляется.</p>
        </div>
      </section>

      <section className="card settings-section">
        <header>
          <Target />
          <div>
            <h2>Обучение</h2>
            <p className="muted small">С какого результата тест считается сданным.</p>
          </div>
        </header>
        <div className="settings-body">
          <div className="field">
            <label htmlFor="threshold">
              Проходной балл: <b>{settings.passThreshold}%</b>
            </label>
            <input id="threshold" type="range" min={40} max={90} step={5} value={settings.passThreshold} onChange={(e) => update({ passThreshold: Number(e.target.value) })} />
            <div className="row between muted small">
              <span>40%</span>
              <span>90%</span>
            </div>
          </div>
        </div>
      </section>

      <section className="card settings-section">
        <header>
          <Palette />
          <div>
            <h2>Внешний вид</h2>
            <p className="muted small">Тема интерфейса.</p>
          </div>
        </header>
        <div className="settings-body">
          <div className="seg big">
            {(
              [
                ['light', 'Светлая', Sun],
                ['dark', 'Тёмная', Moon],
                ['system', 'Как в системе', Monitor],
              ] as [Theme, string, typeof Sun][]
            ).map(([id, label, Icon]) => (
              <button key={id} className={`seg-btn${settings.theme === id ? ' active' : ''}`} onClick={() => update({ theme: id })} aria-pressed={settings.theme === id}>
                <Icon /> {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card settings-section" id="connection" style={{ scrollMarginTop: 90 }}>
        <header>
          <Server />
          <div>
            <h2>Подключение</h2>
            <p className="muted small">Где брать данные: на сервере или в демо-режиме без него.</p>
          </div>
        </header>
        <div className="settings-body">
          <div className="mode-cards">
            <button className={`mode-card${settings.apiMode === 'live' ? ' active' : ''}`} onClick={() => setMode('live')} aria-pressed={settings.apiMode === 'live'}>
              <Plug />
              <strong>Сервер</strong>
              <span className="muted small">Тесты с прокторингом, ИИ-репетитор и анализ ошибок из базы.</span>
            </button>
            <button className={`mode-card${settings.apiMode === 'mock' ? ' active' : ''}`} onClick={() => setMode('mock')} aria-pressed={settings.apiMode === 'mock'}>
              <FlaskConical />
              <strong>Демо-режим</strong>
              <span className="muted small">Всё работает в браузере: для показа без сервера и запасной вариант на защите.</span>
            </button>
          </div>

          {/* Адрес API и токен нужны только разработчику, в сборке для сайта их нет */}
          {import.meta.env.DEV && (
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div className="field">
                <label htmlFor="api-base">Адрес API</label>
                <input id="api-base" className="input mono" value={base} onChange={(e) => setBase(e.target.value)} placeholder="/api" />
                <span className="hint-text">
                  <code>/api</code> — через прокси Vite на localhost:8080. Полный адрес (https://…/api) потребует CORS на бэкенде.
                </span>
              </div>
              <div className="field">
                <label htmlFor="token">JWT-токен Cognito (необязательно)</label>
                <input id="token" className="input mono" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="пока app.auth.enabled=false" autoComplete="off" />
                <span className="hint-text">Отправляется в заголовке Authorization: Bearer.</span>
              </div>
            </div>
          )}
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn btn-secondary" onClick={testConnection} disabled={check.state === 'busy'}>
              {check.state === 'busy' ? <LoaderCircle className="spin" /> : <Plug />} Проверить соединение
            </button>
            {import.meta.env.DEV && (
              <button className="btn btn-primary" onClick={saveConnection} disabled={base === settings.apiBase && token === settings.token}>
                Сохранить
              </button>
            )}
            {check.state === 'ok' && (
              <span className="row small" style={{ color: 'var(--green-text)', gap: 6 }}>
                <CircleCheck size={16} /> {check.text}
              </span>
            )}
            {check.state === 'bad' && (
              <span className="row small" style={{ color: 'var(--red-text)', gap: 6 }}>
                <CircleX size={16} /> {check.text}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="card settings-section">
        <header>
          <Download />
          <div>
            <h2>Данные</h2>
            <p className="muted small">История попыток, задачи и прогресс по курсам хранятся в этом браузере.</p>
          </div>
        </header>
        <div className="settings-body">
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="btn btn-secondary" onClick={exportData}>
              <Download /> Скачать прогресс (JSON)
            </button>
            <button className="btn btn-secondary" onClick={() => setConfirm('demo')}>
              <RotateCcw /> Пересоздать демо-данные
            </button>
            <button className="btn btn-ghost" style={{ color: 'var(--red-text)' }} onClick={() => setConfirm('progress')}>
              <Trash2 /> Сбросить локальный прогресс
            </button>
          </div>
        </div>
      </section>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'demo' ? 'Пересоздать демо-данные?' : 'Сбросить локальный прогресс?'}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setConfirm(null)}>
              Отмена
            </button>
            <button
              className="btn btn-danger"
              onClick={() => {
                if (confirm === 'demo') {
                  resetMockDb();
                  useApp.setState({ demoSeeded: false });
                  toast.success('Демо-данные будут созданы заново при входе в демо-режим');
                } else {
                  resetLocal();
                  resetMockDb();
                  toast.success('Локальный прогресс сброшен');
                }
                qc.invalidateQueries();
                setConfirm(null);
              }}
            >
              {confirm === 'demo' ? 'Пересоздать' : 'Сбросить'}
            </button>
          </>
        }
      >
        {confirm === 'demo'
          ? 'Демо-база в браузере будет создана заново: тесты, прошлые попытки и пример задачи. Данные на сервере не затрагиваются.'
          : 'Удалятся история попыток, задачи у репетитора, отметки уроков и уведомления в этом браузере. Данные на сервере останутся.'}
      </Modal>
    </div>
  );
}
