import { ArrowLeft, ArrowRight, CircleCheck, Circle, ClipboardList, PartyPopper, Sparkles, Undo2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Bar } from '../components/ui/Badge';
import { Tex } from '../components/ui/Tex';
import { Modal } from '../components/ui/Modal';
import { RichText } from '../components/ui/RichText';
import { toast } from '../components/ui/Toaster';
import { courseById } from '../content/courses';
import { useTests } from '../hooks/queries';
import { usePageTitle } from '../hooks/usePageTitle';
import { useStartProblem } from '../hooks/useProblems';
import { courseState } from '../lib/stats';
import { useApp } from '../store/app';
import { NotFound } from './NotFound';

export function Lesson() {
  const { courseId, lessonId } = useParams();
  const course = courseById(courseId);
  const idx = course ? course.lessons.findIndex((l) => l.id === lessonId) : -1;
  const lesson = course && idx >= 0 ? course.lessons[idx] : undefined;
  usePageTitle(lesson?.title ?? 'Урок');

  const progress = useApp((s) => (courseId ? s.courses[courseId] : undefined));
  const completeLesson = useApp((s) => s.completeLesson);
  const uncompleteLesson = useApp((s) => s.uncompleteLesson);
  const setLastLesson = useApp((s) => s.setLastLesson);
  const notify = useApp((s) => s.notify);
  const start = useStartProblem();
  const tests = useTests();
  const navigate = useNavigate();
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (course && lesson) setLastLesson(course.id, lesson.id);
  }, [course, lesson, setLastLesson]);

  if (!course || !lesson) return <NotFound />;

  const done = !!progress?.completed.includes(lesson.id);
  const prev = course.lessons[idx - 1];
  const next = course.lessons[idx + 1];
  const st = courseState(course, progress);
  const test = tests.data?.find((t) => t.topic === course.topic);

  const markDone = () => {
    const nowFinished = completeLesson(course.id, lesson.id, course.lessons.length);
    if (nowFinished) {
      notify({ kind: 'success', title: `Курс «${course.title}» пройден`, text: 'Закрепите результат тестом по теме.', to: `/tests?topic=${course.topic}` });
      setFinished(true);
    }
    return nowFinished;
  };

  const goNext = () => {
    const nowFinished = done ? false : markDone();
    if (nowFinished) return;
    if (next) navigate(`/courses/${course.id}/${next.id}`);
    else navigate(`/courses/${course.id}`);
  };

  return (
    <div className="page lesson-page">
      <div className="row wrap between">
        <Link to={`/courses/${course.id}`} className="card-link back-link">
          <ArrowLeft /> {course.title}
        </Link>
        <div className="row" style={{ minWidth: 220 }}>
          <span className="muted small">
            Урок {idx + 1} из {course.lessons.length}
          </span>
          <Bar value={st.pct} thin label={`Курс пройден на ${st.pct}%`} />
        </div>
      </div>

      <div className="lesson-layout">
        <article className="card lesson-body">
          <div className="row wrap between" style={{ marginBottom: 16 }}>
            <h1 style={{ fontSize: 24 }}>{lesson.title}</h1>
            {done && (
              <span className="badge tone-green">
                <CircleCheck /> Пройден
              </span>
            )}
          </div>
          <RichText>{lesson.body}</RichText>

          {lesson.practice.length > 0 && (
            <div className="practice">
              <h3>
                <Sparkles size={16} /> Практика с ИИ-репетитором
              </h3>
              <p className="muted small">Откройте задачу — репетитор сначала даст подсказку, а полное решение покажет только по запросу.</p>
              <div className="practice-list">
                {lesson.practice.map((p) => (
                  <button key={p.latex} className="practice-item" disabled={start.isPending} onClick={() => start.mutate({ latex: p.latex, topic: course.topic })}>
                    <Tex tex={p.latex} />
                    <span className="card-link">
                      Решить <ArrowRight />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="lesson-nav">
            <button className="btn btn-secondary" disabled={!prev} onClick={() => prev && navigate(`/courses/${course.id}/${prev.id}`)}>
              <ArrowLeft /> Назад
            </button>
            {done ? (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  uncompleteLesson(course.id, lesson.id);
                  toast.info('Отметка снята');
                }}
              >
                <Undo2 /> Снять отметку
              </button>
            ) : (
              <button
                className="btn btn-soft"
                onClick={() => {
                  if (!markDone()) toast.success('Урок отмечен как пройденный');
                }}
              >
                <CircleCheck /> Отметить пройденным
              </button>
            )}
            <button className="btn btn-primary" onClick={goNext}>
              {next ? (
                <>
                  Следующий урок <ArrowRight />
                </>
              ) : (
                'Завершить курс'
              )}
            </button>
          </div>
        </article>

        <aside className="card lesson-aside">
          <h3 style={{ marginBottom: 10 }}>Уроки курса</h3>
          <ol className="lesson-mini">
            {course.lessons.map((l, i) => {
              const ldone = progress?.completed.includes(l.id);
              return (
                <li key={l.id}>
                  <Link to={`/courses/${course.id}/${l.id}`} className={l.id === lesson.id ? 'active' : undefined}>
                    {ldone ? <CircleCheck className="ok" /> : <Circle />}
                    <span>
                      {i + 1}. {l.title}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          {test && (
            <button className="btn btn-secondary btn-block" style={{ marginTop: 14 }} onClick={() => navigate(`/tests?topic=${course.topic}`)}>
              <ClipboardList /> Тест по теме
            </button>
          )}
        </aside>
      </div>

      <Modal
        open={finished}
        onClose={() => setFinished(false)}
        icon={
          <span className="tile tone-green">
            <PartyPopper />
          </span>
        }
        title={`Курс «${course.title}» пройден!`}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => navigate('/courses')}>
              К курсам
            </button>
            {test ? (
              <button className="btn btn-primary" onClick={() => navigate(`/tests?topic=${course.topic}`)}>
                Пройти тест
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => setFinished(false)}>
                Отлично
              </button>
            )}
          </>
        }
      >
        Все {course.lessons.length} урока пройдены. Проверьте себя в тесте — результат попадёт в анализ ошибок.
      </Modal>
    </div>
  );
}
