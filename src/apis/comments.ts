import {type InfiniteData, useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging, useForgetPreviousFilters} from './cursor';
import type {CommentDto, CursorResponseComment, FindCommentsQuery} from './types';

const LIST_KEY = ['comments'];

const commentsPath = (playlistId: string) => `/api/playlists/${playlistId}/comments`;

export function useComments(playlistId: string, sortDirection: FindCommentsQuery['sortDirection']) {
  const query = useInfiniteQuery({
    queryKey: [...LIST_KEY, playlistId, sortDirection],
    queryFn: async ({pageParam, signal}) => {
      const params: FindCommentsQuery = {...pageParam, limit: 10, sortDirection};
      return (await client.get<CursorResponseComment>(commentsPath(playlistId), {params, signal})).data;
    },
    ...cursorPaging,
  });
  useForgetPreviousFilters(LIST_KEY, {playlistId, sortDirection});
  return query;
}

export function useCreateComment(playlistId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) => (await client.post<CommentDto>(commentsPath(playlistId), {text})).data,
    onSuccess: () => {
      const queryKey = [...LIST_KEY, playlistId];
      // 첫 페이지로 돌아가도록 이어서 불러온 페이지는 버린다.
      queryClient.setQueriesData<InfiniteData<CursorResponseComment>>(
        {queryKey},
        data => data && {pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1)},
      );
      return queryClient.invalidateQueries({queryKey});
    },
  });
}

export function useUpdateComment(playlistId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({commentId, text}: {commentId: string; text: string}) =>
      client.patch(`${commentsPath(playlistId)}/${commentId}`, {text}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: [...LIST_KEY, playlistId]}),
  });
}

export function useDeleteComment(playlistId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commentId: string) => client.delete(`${commentsPath(playlistId)}/${commentId}`),
    onSuccess: () => queryClient.invalidateQueries({queryKey: [...LIST_KEY, playlistId]}),
  });
}
