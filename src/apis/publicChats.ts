import {useQuery, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {reloadQueries} from './reload';
import type {ChatMessage, ContentType} from './types';

const historyKey = (type: ContentType) => ['public-chats', type];

/** 유형마다 남아 있는 최근 7일의 대화를 한 번에 받는다. */
export function usePublicChatHistory(type: ContentType) {
  return useQuery({
    queryKey: historyKey(type),
    queryFn: async ({signal}) => (await client.get<ChatMessage[]>('/api/public-chats', {params: {type}, signal})).data,
    // 닫아 둔 동안의 메시지는 오지 않으므로 열 때마다 다시 조회한다.
    staleTime: 0,
  });
}

/** 구독한 뒤에 부른다. 첫 조회가 진행 중이면 구독 전의 이력일 수 있어 끝난 뒤 한 번 더 조회한다. */
export function useReloadPublicChatHistory(type: ContentType) {
  const queryClient = useQueryClient();
  return () => reloadQueries(queryClient, historyKey(type));
}
