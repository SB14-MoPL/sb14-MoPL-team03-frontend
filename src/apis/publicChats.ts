import {useQuery} from '@tanstack/react-query';
import {client} from './client';
import type {ChatMessage, ContentType} from './types';

/** 유형마다 남아 있는 최근 7일의 대화를 한 번에 받는다. */
export function usePublicChatHistory(type: ContentType) {
  return useQuery({
    queryKey: ['public-chats', type],
    queryFn: async ({signal}) => (await client.get<ChatMessage[]>('/api/public-chats', {params: {type}, signal})).data,
    // 닫아 둔 동안의 메시지는 오지 않으므로 열 때마다 다시 조회한다.
    staleTime: 0,
  });
}
