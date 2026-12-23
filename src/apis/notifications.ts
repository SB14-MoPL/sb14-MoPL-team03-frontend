import {useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {useRef} from 'react';
import {useServerEvent} from '@/realtime/hooks';
import {client} from './client';
import {cursorPaging} from './cursor';
import {reloadQueries} from './reload';
import type {CursorResponseNotificationDto, FindNotificationsQuery, NotificationReadRequest} from './types';

const queryKey = ['notifications'];

/** 알림 목록과 안 읽은 개수. 새 알림이 오거나 실시간 연결이 다시 열리면 다시 불러온다. */
export function useNotifications() {
  const queryClient = useQueryClient();
  /** 알림함을 열 때의 조회. 끝날 때까지 다른 재조회를 미뤄, 그사이 온 알림이 읽음 범위에 들어가지 않게 한다. */
  const opening = useRef<Promise<unknown>>(undefined);
  const reload = async () => {
    await opening.current;
    await reloadQueries(queryClient, queryKey);
  };
  useServerEvent(
    'notifications',
    () => void reload(),
    () => void reload(),
  );

  const query = useInfiniteQuery({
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

  /** 알림함을 열 때 쓴다. 목록을 다시 불러오고 거기까지만 읽음으로 바꾼다. 조회 오류는 query에 남는다. */
  const {mutate: openInbox} = useMutation({
    mutationFn: async () => {
      const refetching = query.refetch();
      opening.current = refetching;
      const {data, isSuccess} = await refetching;
      const firstPage = data?.pages[0];
      if (!isSuccess || !firstPage?.unreadCount) return;
      const request: NotificationReadRequest = {readThrough: firstPage.readThrough};
      await client.post('/api/notifications/read-all', request);
      await reload();
    },
  });

  return {query, openInbox};
}
