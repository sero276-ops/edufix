import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Куда dev-сервер проксирует /api. Бэкенд без CORS-настроек, поэтому ходим через прокси.
  const target = env.BACKEND_URL || 'http://localhost:8080';
  const proxy: Record<string, ProxyOptions> = {
    '/api': {
      target,
      changeOrigin: true,
      configure: (p) => {
        // Spring видит запрос как same-origin: убираем Origin, чтобы не упереться в CORS.
        p.on('proxyReq', (req) => req.removeHeader('origin'));
      },
    },
  };
  return {
    plugins: [react()],
    build: { chunkSizeWarningLimit: 800 },
    base: env.VITE_BASE || '/',
    server: { port: 3000, proxy },
    preview: { port: 3000, proxy },
  };
});
