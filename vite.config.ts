import {fileURLToPath, URL} from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {msw} from 'msw/vite';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  // msw()는 개발 서버에서만 서비스 워커 파일을 내려준다. 운영 빌드에는 넣지 않는다.
  plugins: [react(), tailwindcss(), msw()],
  resolve: {
    alias: {'@': fileURLToPath(new URL('./src', import.meta.url))},
  },
  server: {
    // Mock을 끄면(VITE_USE_MOCK=false) 백엔드로 넘긴다. 브라우저에는 같은 출처라 CORS 설정이 필요 없고 쿠키도 그대로 오간다.
    proxy: {'/api': 'http://localhost:8080', '/ws': {target: 'ws://localhost:8080', ws: true}},
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
