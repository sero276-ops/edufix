import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { useMode } from '../store/app';

export function useTests() {
  const mode = useMode();
  return useQuery({ queryKey: [mode, 'tests'], queryFn: () => api().listTests() });
}

export function useErrorsByTopic() {
  const mode = useMode();
  return useQuery({ queryKey: [mode, 'errors-by-topic'], queryFn: () => api().errorsByTopic() });
}

export function usePing() {
  const mode = useMode();
  return useQuery({
    queryKey: [mode, 'ping'],
    queryFn: () => api().ping(),
    refetchInterval: (q) => (q.state.status === 'error' ? 8_000 : 30_000),
    retry: 0,
    staleTime: 5_000,
  });
}
