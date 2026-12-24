import { useEffect, useState } from 'react';
import { useApp } from '../store/app';

const mq = () => window.matchMedia('(prefers-color-scheme: dark)');

export function useResolvedTheme(): 'light' | 'dark' {
  const theme = useApp((s) => s.settings.theme);
  const [sysDark, setSysDark] = useState(() => mq().matches);
  useEffect(() => {
    const m = mq();
    const on = () => setSysDark(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return theme === 'system' ? (sysDark ? 'dark' : 'light') : theme;
}

export function useApplyTheme() {
  const resolved = useResolvedTheme();
  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
  }, [resolved]);
}
