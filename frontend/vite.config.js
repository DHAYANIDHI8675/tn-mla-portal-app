import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: ['terminal.local'],
    port: 5173,
    strictPort: true,
    open: true,
    proxy: {
      // Forwards /api/* calls to the FastAPI backend during local dev,
      // so the frontend can just call fetch('/api/...') with no CORS setup.
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
