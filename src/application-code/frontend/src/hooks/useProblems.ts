import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { api, describeError } from '../api';
import { toast } from '../components/ui/Toaster';
import { guessTopic } from '../lib/topics';
import { useApp, type ProblemRecord } from '../store/app';

/** Создать задачу текстом и открыть её у репетитора. */
export function useStartProblem() {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async ({ latex, topic }: { latex: string; topic?: string }) => {
      const clean = latex.trim();
      const p = await api().createProblem(clean, topic || guessTopic(clean));
      return p;
    },
    onSuccess: (p) => {
      saveProblem({ ...p, source: 'text' });
      navigate(`/assistant?problem=${p.id}`);
    },
    onError: (e) => toast.error(describeError(e, 'problem')),
  });
}

/** Распознать фото/рисунок, сохранить и открыть шаг подтверждения. */
export function useRecognize(source: 'canvas' | 'photo', opts: { navigateTo?: boolean } = {}) {
  const navigate = useNavigate();
  return useMutation({
    mutationFn: ({ base64, mimeType }: { base64: string; mimeType: string }) => api().recognize(base64, mimeType),
    onSuccess: (p) => {
      saveProblem({ ...p, source });
      if (opts.navigateTo) navigate(`/assistant?problem=${p.id}&confirm=1`);
    },
  });
}

export function saveProblem(p: { id: string; latex: string; topic: string; source: ProblemRecord['source'] }) {
  const { addProblem, settings } = useApp.getState();
  addProblem({ id: p.id, latex: p.latex, topic: p.topic, source: p.source, createdAt: Date.now(), hints: [], mode: settings.apiMode });
}
