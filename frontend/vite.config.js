import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, /api and /images go to the Express API so the app runs same-origin.
// eslint-disable-next-line no-undef
const API = process.env.VITE_DEV_API || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/images': { target: API, changeOrigin: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/images': { target: API, changeOrigin: true },
    },
  },
});
