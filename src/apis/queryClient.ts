import {QueryClient} from '@tanstack/react-query';
import {isAxiosError} from 'axios';

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // 4xx는 다시 보내도 결과가 같으므로 연결 실패와 5xx만 한 번 더 시도한다.
        retry: (count, error) => count < 1 && !(isAxiosError(error) && error.response && error.response.status < 500),
      },
    },
  });
