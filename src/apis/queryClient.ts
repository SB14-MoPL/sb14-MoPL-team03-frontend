import {QueryClient} from '@tanstack/react-query';
import {isAxiosError} from 'axios';
import {useAuthStore} from '@/stores/authStore';

export function createQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // 4xx는 다시 보내도 결과가 같으므로 연결 실패와 5xx만 한 번 더 시도한다.
        retry: (count, error) => count < 1 && !(isAxiosError(error) && error.response && error.response.status < 500),
      },
    },
  });
  // 세션이 바뀌면 앞 회원의 데이터와 진행 중인 조회를 여기서 모두 비운다.
  useAuthStore.subscribe((state, previous) => {
    if (state.sessionId !== previous.sessionId) queryClient.clear();
  });
  return queryClient;
}
