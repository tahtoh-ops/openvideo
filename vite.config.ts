import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/openvideo/',
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8787' } },
  build: { target: 'es2022' },
});
