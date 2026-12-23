import {QueryClientProvider} from '@tanstack/react-query';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router';
import {refreshSession} from '@/apis/client';
import {createQueryClient} from '@/apis/queryClient';
import {useAuthStore} from '@/stores/authStore';
import App from './App';
import './index.css';

// 운영 빌드에서는 이 조건이 false로 바뀌어 Mock 코드가 통째로 빠진다.
if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false') {
  const {startMockWorker} = await import('./mocks/browser');
  await startMockWorker();
}

// 새로고침해도 로그인이 이어지도록 토큰부터 다시 받아 본다.
refreshSession().catch(() => {
  const {status, clearSession} = useAuthStore.getState();
  if (status === 'checking') clearSession();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={createQueryClient()}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
