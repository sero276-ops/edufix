import { ArrowLeft, CircleCheck, Circle, ClipboardList, Clock, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Bar } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { toast } from '../components/ui/Toaster';
import { courseById } from '../content/courses';
import { disciplineById } from '../content/disciplines';
import { useTests } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { courseState } from '../lib/stats';
import { useApp } from '../store/app';
import { NotFound } from './NotFound';

export function CourseDetail() {
  const { courseId } = useParams();
  const course = courseById(courseId);
  usePageTitle(course?.title ?? 'Курс');
  const progress = useApp((s) => (courseId ? s.courses[courseId] : undefined));
  const startCourse = useApp((s) => s.startCourse);
  const resetCourse = useApp((s) => s.resetCourse);
  const tests = useTests();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);

  if (!course) return <NotFound />;
  const st = courseState(course, progress);
  const test = tests.data?.find((t) => t.topic === course.topic);
  const Icon = course.icon;

  return (
    <div className="page">
      <Link to="/courses" className="card-link back-link">
        <ArrowLeft /> Все курсы
      </Link>
      <section className="card course-hero">
        <span className={`tile tone-${course.tone}`} style={{ width: 56, height: 56 }}>
          <Icon />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span className="muted small">{disciplineById(course.discipline)?.title} · {course.level}</span>
          <h1 style={{ fontSize: 26 }}>{course.title}</h1>
          <p className="muted">{course.description}</p>
          <div className="row" style={{ marginTop: 14, maxWidth: 460 }}>
            <Bar value={st.pct} label={`Пройдено ${st.pct}%`} />
            <span className="num small">{st.pct}%</span>
          </div>
        </div>
        <div className="stack" style={{ alignItems: 'stretch', minWidth: 200 }}>
          <button
            className="btn btn-primary btn-lg"
            onClick={() => {
              startCourse(course.id);
              navigate(`/courses/${course.id}/${st.next.id}`);
            }}
          >
            {st.status === 'not_started' ? 'Начать обучение' : st.status === 'completed' ? 'Повторить курс' : 'Продолжить'}
          </button>
          {test && (
            <button className="btn btn-secondary" onClick={() => navigate(`/tests?topic=${course.topic}`)}>
              <ClipboardList /> Тест по теме
            </button>
          )}
          {progress && (
            <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(true)}>
              <RotateCcw /> Сбросить прогресс
            </button>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Программа курса</h2>
          <span className="muted small">
            {st.done} из {st.total} уроков пройдено
          </span>
        </div>
        <ol className="lesson-list">
          {course.lessons.map((l, i) => {
            const done = progress?.completed.includes(l.id);
            return (
              <li key={l.id}>
                <Link to={`/courses/${course.id}/${l.id}`} className={`lesson-item${done ? ' done' : ''}`} onClick={() => startCourse(course.id)}>
                  {done ? <CircleCheck className="lesson-check" /> : <Circle className="lesson-check" />}
                  <span className="lesson-num">Урок {i + 1}</span>
                  <strong>{l.title}</strong>
                  <span className="muted small row" style={{ gap: 4, marginLeft: 'auto' }}>
                    <Clock size={14} /> {l.minutes} мин
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Сбросить прогресс курса?"
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setConfirmReset(false)}>
              Отмена
            </button>
            <button
              className="btn btn-danger"
              onClick={() => {
                resetCourse(course.id);
                setConfirmReset(false);
                toast.info(`Прогресс курса «${course.title}» сброшен`);
              }}
            >
              Сбросить
            </button>
          </>
        }
      >
        Отметки о пройденных уроках удалятся. Результаты тестов и задачи у репетитора останутся.
      </Modal>
    </div>
  );
}
