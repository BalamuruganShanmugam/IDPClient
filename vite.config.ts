import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  // npm run dev: forward API calls to the Bold IDP server, as nginx does in Docker (same-origin /api, no CORS).
  // Override the address with BOLD_IDP_DEV_API_TARGET in .env.local. Not used when VITE_BOLD_IDP_API_BASE_URL is set.
  const apiTarget = loadEnv(mode, process.cwd(), '').BOLD_IDP_DEV_API_TARGET || 'http://localhost:56433';
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
        '/health': { target: apiTarget, changeOrigin: true },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      globals: true,
      // Only this application's tests. The reference harness and prototype folders have their own specs.
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
    },
  };
});
