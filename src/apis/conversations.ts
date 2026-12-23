import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {isAxiosError} from 'axios';
import {publish} from '@/realtime/realtimeClient';
import {useServerEvent, useSubscription} from '@/realtime/hooks';
import {client} from './client';
import {cursorPaging} from './cursor';
import {reloadQueries} from './reload';
import type {
  ConversationCreateRequest,
  ConversationDto,
  CursorResponseConversationDto,
  CursorResponseDirectMessageDto,
  DirectMessageDto,
  FindConversationsQuery,
  FindMessagesQuery,
  UserProfileDto,
} from './types';

const listKey = ['conversations', 'list'];
const detailKey = (conversationId: string) => ['conversations', 'detail', conversationId];
const messagesKey = (conversationId: string) => ['conversations', 'messages', conversationId];
const withKey = ['conversations', 'with'];
const readKey = (conversationId: string) => ['conversations', 'read', conversationId];

export function useConversations(keywordLike: string | undefined) {
  return useInfiniteQuery({
    queryKey: [...listKey, keywordLike],
    queryFn: async ({pageParam, signal}) => {
      const params: FindConversationsQuery = {
        keywordLike,
        ...pageParam,
        limit: 20,
        sortBy: 'createdAt',
        sortDirection: 'DESCENDING',
      };
      return (await client.get<CursorResponseConversationDto>('/api/conversations', {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/**
 * 닫힌 대화에 메시지가 오면 대화 목록과, 첫 메시지를 쓰던 상대와의 대화가 생겼는지를 다시 불러온다.
 * 열린 대화는 WebSocket으로 받는다. 로그인한 화면에서 한 번만 쓴다.
 */
export function useConversationUpdates() {
  const queryClient = useQueryClient();
  const reload = () => {
    void reloadQueries(queryClient, listKey);
    void reloadQueries(queryClient, withKey);
  };
  useServerEvent<DirectMessageDto>('direct-messages', reload, reload);
}

export function useConversation(conversationId: string) {
  return useQuery({
    queryKey: detailKey(conversationId),
    queryFn: async ({signal}) =>
      (await client.get<ConversationDto>(`/api/conversations/${conversationId}`, {signal})).data,
  });
}

/** 그 회원과 나눈 대화. 없으면 null이다. */
export function useConversationWith(userId: string) {
  return useQuery({
    queryKey: [...withKey, userId],
    queryFn: async ({signal}) =>
      (await client.get<ConversationDto | null>('/api/conversations/with', {params: {userId}, signal})).data,
    gcTime: 0, // 대화가 생기기 전의 null을 다음에 다시 쓰지 않는다
  });
}

/** 아직 대화가 없는 상대의 이름과 사진 */
export function useRecipient(userId: string) {
  return useQuery({
    queryKey: ['conversations', 'recipient', userId],
    queryFn: async ({signal}) => (await client.get<UserProfileDto>(`/api/users/${userId}`, {signal})).data,
  });
}

/** 최신 메시지부터 불러오고, 대화를 열어 둔 동안 새 메시지를 WebSocket으로 받아 맨 앞에 더한다. */
export function useMessages(conversationId: string) {
  const queryClient = useQueryClient();
  const queryKey = messagesKey(conversationId);
  const reload = () => void reloadQueries(queryClient, queryKey);

  const handleMessage = (message: DirectMessageDto) => {
    // 불러오는 중이면 먼저 보낸 요청의 응답이 새 메시지를 덮어쓰므로 다시 불러온다.
    const mustReload = queryClient.isFetching({queryKey}) > 0;
    queryClient.setQueryData<InfiniteData<CursorResponseDirectMessageDto>>(queryKey, data => {
      const [first, ...rest] = data?.pages ?? [];
      if (!data || !first || first.data.some(({id}) => id === message.id)) return data;
      return {...data, pages: [{...first, data: [message, ...first.data]}, ...rest]};
    });
    if (mustReload) reload();
    void reloadQueries(queryClient, listKey);
  };
  useSubscription(`/sub/conversations/${conversationId}/direct-messages`, handleMessage, reload);

  return useInfiniteQuery({
    queryKey,
    queryFn: async ({pageParam, signal}) => {
      const params: FindMessagesQuery = {
        ...pageParam,
        limit: 20,
        sortBy: 'createdAt',
        sortDirection: 'DESCENDING',
      };
      const url = `/api/conversations/${conversationId}/direct-messages`;
      return (await client.get<CursorResponseDirectMessageDto>(url, {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/** 연결돼 있지 않으면 보내지 않고 false를 돌려준다. 보낸 메시지도 구독으로 돌아온다. */
export const sendMessage = (conversationId: string, content: string) =>
  publish(`/pub/conversations/${conversationId}/direct-messages`, {content});

/** 첫 메시지를 보내면서 대화를 만든다. */
export function useCreateConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (request: ConversationCreateRequest) =>
      (await client.post<ConversationDto>('/api/conversations', request)).data,
    onSuccess: () => void queryClient.invalidateQueries({queryKey: listKey}),
  });
}

/** 받은 메시지를 messageId까지 읽음으로 바꾼다. 연결 실패와 5xx면 두 번 더 시도한다. */
export function useReadMessage(conversationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: readKey(conversationId),
    retry: (count, error) => count < 2 && !(isAxiosError(error) && error.response && error.response.status < 500),
    mutationFn: (messageId: string) =>
      client.post(`/api/conversations/${conversationId}/direct-messages/${messageId}/read`),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({queryKey: listKey}),
        queryClient.invalidateQueries({queryKey: detailKey(conversationId)}),
      ]),
  });
}

/** 열어 둔 대화의 읽음 저장이 끝내 실패했는지 */
export function useIsReadFailed(conversationId: string) {
  const statuses = useMutationState({
    filters: {mutationKey: readKey(conversationId)},
    select: mutation => mutation.state.status,
  });
  return statuses.at(-1) === 'error';
}
