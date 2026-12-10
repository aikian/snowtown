import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/snowtown/',
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/snowtown/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/snowtown/, ''),
      },
      '/snowtown/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
