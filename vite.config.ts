import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/snowtown/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        // 3D 엔진은 배포마다 거의 안 바뀌니 따로 묶어 브라우저 캐시를 오래 쓰게
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (id.includes('node_modules/@react-three/') || id.includes('node_modules/three-stdlib') || id.includes('node_modules/troika')) return 'r3f';
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
          return undefined;
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/snowtown/ws': {
        target: 'http://localhost:3001',
        ws: true,
        changeOrigin: true,
      },
      '/snowtown/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
