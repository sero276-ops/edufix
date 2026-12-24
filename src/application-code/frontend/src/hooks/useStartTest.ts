import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, describeError, type TestDto } from '../api';
import { toast } from '../components/ui/Toaster';
import { useApp } from '../store/app';

/** POST /api/tests/{id}/start → запоминаем вопросы локально → открываем тестовую комнату. */
export function useStartTest() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (test: TestDto) => ({ test, res: await api().startTest(test.id) }),
    onSuccess: ({ test, res }) => {
      const { addAttempt, settings } = useApp.getState();
      if (!res.questions.length) {
        toast.warning('В этом тесте пока нет вопросов');
      }
      addAttempt({
        attemptId: res.attemptId,
        testId: test.id,
        title: test.title,
        topic: test.topic,
        strict: test.strict_mode,
        startedAt: Date.now(),
        timeLimitS: test.time_limit_s,
        maxScore: res.questions.reduce((n, q) => n + Number(q.points || 0), 0),
        questions: res.questions,
        answers: {},
        status: 'IN_PROGRESS',
        score: null,
        warnings: 0,
        mode: settings.apiMode,
      });
      navigate(`/tests/attempt/${res.attemptId}`);
    },
    onError: (e) => toast.error(describeError(e)),
  });
}
