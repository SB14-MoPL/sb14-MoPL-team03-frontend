import {useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {useServerEvent} from '@/realtime/hooks';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {CursorResponseNotificationDto, FindNotificationsQuery, NotificationReadRequest} from './types';

const queryKey = ['notifications'];

/** 알림 목록과 안 읽은 개수. 새 알림이 오거나 실시간 연결이 다시 열리면 다시 불러온다. */
export function useNotifications() {
  const queryClient = useQueryClient();
  const reload = () => void queryClient.invalidateQueries({queryKey});
  useServerEvent('notifications', reload, reload);

  return useInfiniteQuery({
    queryKey,
    queryFn: async ({pageParam, signal}) => {
      const params: FindNotificationsQuery = {
        ...pageParam,
        limit: 20,
        sortBy: 'createdAt',
        sortDirection: 'DESCENDING',
      };
      return (await client.get<CursorResponseNotificationDto>('/api/notifications', {params, signal})).data;
    },
    ...cursorPaging,
  });
}

export function useReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: NotificationReadRequest) => client.post('/api/notifications/read-all', request),
    onSuccess: () => queryClient.invalidateQueries({queryKey}),
  });
}
