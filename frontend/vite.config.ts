import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // forward api calls to the express server so we don't need CORS in dev
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
