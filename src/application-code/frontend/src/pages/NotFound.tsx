import { Compass, House, TriangleAlert } from 'lucide-react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';

export function NotFound() {
  return (
    <div className="page">
      <div className="card notfound">
        <span className="tile tone-primary" style={{ width: 64, height: 64 }}>
          <Compass size={30} />
        </span>
        <h1>Страница не найдена</h1>
        <p className="muted">Возможно, ссылка устарела. Вернитесь на главную или воспользуйтесь поиском.</p>
        <Link to="/dashboard" className="btn btn-primary">
          <House /> На главную
        </Link>
      </div>
    </div>
  );
}

export function ErrorPage() {
  const err = useRouteError();
  const text = isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : err instanceof Error ? err.message : 'Неизвестная ошибка';
  return (
    <div className="page" style={{ maxWidth: 640, paddingTop: 80 }}>
      <div className="card notfound">
        <span className="tile tone-red" style={{ width: 64, height: 64 }}>
          <TriangleAlert size={30} />
        </span>
        <h1>Что-то сломалось</h1>
        <p className="muted">{text}</p>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-secondary" onClick={() => location.reload()}>
            Перезагрузить
          </button>
          <a href="/" className="btn btn-primary">
            На главную
          </a>
        </div>
      </div>
    </div>
  );
}
