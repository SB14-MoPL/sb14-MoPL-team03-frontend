import {useInfiniteQuery, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {
  CursorResponseGroup,
  CursorResponseItem,
  CursorResponsePlaylistCard,
  FindContentPlaylistsQuery,
  FindPlaylistItemsQuery,
  FindPlaylistsQuery,
  PlaylistCreateRequest,
  PlaylistDto,
  PlaylistGroupDto,
  PlaylistItemDto,
  PlaylistUpdateRequest,
  ReactionKind,
  VideoDto,
} from './types';

export type PlaylistsFilter = Pick<FindPlaylistsQuery, 'typeEqual' | 'keywordLike' | 'sortBy' | 'sortDirection'>;

/** 작품별로 묶은 플레이리스트. 묶음마다 처음 5개가 들어 있다. */
export function usePlaylistGroups(filter: PlaylistsFilter) {
  return useInfiniteQuery({
    queryKey: ['playlists', 'groups', filter],
    queryFn: async ({pageParam, signal}) => {
      const params: FindPlaylistsQuery = {...filter, ...pageParam, limit: 4};
      return (await client.get<CursorResponseGroup>('/api/playlists', {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/** 묶음 하나를 이어서 불러온다. 처음 5개는 묶음 목록에서 받은 것을 그대로 쓴다. */
export function useGroupPlaylists(group: PlaylistGroupDto, filter: PlaylistsFilter, groupUpdatedAt: number) {
  const {keywordLike, sortBy, sortDirection} = filter;
  return useInfiniteQuery({
    queryKey: ['playlists', 'group', group.content.id, {keywordLike, sortBy, sortDirection}],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentPlaylistsQuery = {
        view: 'TAB',
        keywordLike,
        sortBy,
        sortDirection,
        ...pageParam,
        limit: 5,
      };
      const path = `/api/contents/${group.content.id}/playlists`;
      return (await client.get<CursorResponsePlaylistCard>(path, {params, signal})).data;
    },
    ...cursorPaging,
    initialData: {pages: [group.playlists], pageParams: [cursorPaging.initialPageParam]},
    initialDataUpdatedAt: groupUpdatedAt,
  });
}

/** 작품 하나에 연결된 플레이리스트. 제목과 작성자로 찾는다. */
export function useContentPlaylists(
  contentId: string,
  filter: Pick<FindContentPlaylistsQuery, 'keywordLike' | 'sortBy' | 'sortDirection'>,
) {
  return useInfiniteQuery({
    queryKey: ['playlists', 'content', contentId, filter],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentPlaylistsQuery = {view: 'DETAIL', ...filter, ...pageParam, limit: 5};
      const path = `/api/contents/${contentId}/playlists`;
      return (await client.get<CursorResponsePlaylistCard>(path, {params, signal})).data;
    },
    ...cursorPaging,
  });
}

export function usePlaylist(playlistId: string) {
  return useQuery({
    queryKey: ['playlists', 'detail', playlistId],
    queryFn: async ({signal}) => (await client.get<PlaylistDto>(`/api/playlists/${playlistId}`, {signal})).data,
  });
}

/** 영상을 추가한 순서로 이어서 불러온다. 처음 5개는 상세에서 받은 것을 그대로 쓴다. */
export function usePlaylistItems(playlist: PlaylistDto, playlistUpdatedAt: number) {
  return useInfiniteQuery({
    queryKey: ['playlists', 'items', playlist.id],
    queryFn: async ({pageParam, signal}) => {
      const params: FindPlaylistItemsQuery = {...pageParam, limit: 5, sortDirection: 'ASCENDING'};
      return (await client.get<CursorResponseItem>(`/api/playlists/${playlist.id}/items`, {params, signal})).data;
    },
    ...cursorPaging,
    initialData: {pages: [playlist.items], pageParams: [cursorPaging.initialPageParam]},
    initialDataUpdatedAt: playlistUpdatedAt,
  });
}

/** 유튜브 링크가 재생할 수 있는 영상인지 확인한다. */
export function useCheckVideo() {
  return useMutation({
    mutationFn: async (url: string) => (await client.post<VideoDto>('/api/videos/preview', {url})).data,
  });
}

function useInvalidatePlaylists() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({queryKey: ['playlists']});
}

export function useCreatePlaylist() {
  return useMutation({
    mutationFn: async (request: PlaylistCreateRequest) =>
      (await client.post<PlaylistDto>('/api/playlists', request)).data,
    onSuccess: useInvalidatePlaylists(),
  });
}

export function useUpdatePlaylist(playlistId: string) {
  return useMutation({
    mutationFn: (request: PlaylistUpdateRequest) => client.patch(`/api/playlists/${playlistId}`, request),
    onSuccess: useInvalidatePlaylists(),
  });
}

export function useDeletePlaylist(playlistId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.delete(`/api/playlists/${playlistId}`),
    // 아직 열려 있는 상세를 다시 불러오면 404가 나므로, 표시만 해 두고 목록으로 갔을 때 불러온다.
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['playlists'], refetchType: 'none'}),
  });
}

export function useAddPlaylistItem(playlistId: string) {
  return useMutation({
    mutationFn: async (url: string) =>
      (await client.post<PlaylistItemDto>(`/api/playlists/${playlistId}/items`, {url})).data,
    onSuccess: useInvalidatePlaylists(),
  });
}

export function useRemovePlaylistItem(playlistId: string) {
  return useMutation({
    mutationFn: (itemId: string) => client.delete(`/api/playlists/${playlistId}/items/${itemId}`),
    onSuccess: useInvalidatePlaylists(),
  });
}

/**
 * 반응과 구독은 응답을 기다리지 않고 상세의 숫자와 버튼부터 바꾼다.
 * 빠르게 여러 번 눌러도 요청은 누른 순서대로 하나씩 보내고, 마지막 요청이 끝나면 서버 값으로 맞춘다.
 */
function useOptimisticPlaylist<T>(
  playlistId: string,
  mutationFn: (variables: T) => Promise<unknown>,
  apply: (playlist: PlaylistDto, variables: T) => PlaylistDto,
) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePlaylists();
  const queryKey = ['playlists', 'detail', playlistId];
  const mutationKey = ['playlists', 'optimistic', playlistId];
  return useMutation({
    mutationKey,
    scope: {id: mutationKey.join('/')},
    mutationFn,
    onMutate: async variables => {
      await queryClient.cancelQueries({queryKey});
      queryClient.setQueryData<PlaylistDto>(queryKey, playlist => playlist && apply(playlist, variables));
    },
    onSettled: () => {
      if (queryClient.isMutating({mutationKey}) === 1) void invalidate();
    },
  });
}

/** 내 반응을 정한다. null이면 취소한다. */
export function useSetReaction(playlistId: string) {
  const path = `/api/playlists/${playlistId}/reaction`;
  return useOptimisticPlaylist<ReactionKind | null>(
    playlistId,
    kind => (kind ? client.put(path, {kind}) : client.delete(path)),
    (playlist, kind) => {
      const previous = playlist.myReaction?.kind;
      const change = (target: ReactionKind) => Number(kind === target) - Number(previous === target);
      return {
        ...playlist,
        myReaction: kind && {kind},
        likeCount: playlist.likeCount + change('LIKE'),
        dislikeCount: playlist.dislikeCount + change('DISLIKE'),
      };
    },
  );
}

export function useSetSubscription(playlistId: string) {
  const path = `/api/playlists/${playlistId}/subscription`;
  return useOptimisticPlaylist<boolean>(
    playlistId,
    isSubscribed => (isSubscribed ? client.post(path) : client.delete(path)),
    (playlist, isSubscribed) => ({
      ...playlist,
      subscribedByMe: isSubscribed,
      subscriberCount: playlist.subscriberCount + Number(isSubscribed) - Number(playlist.subscribedByMe),
    }),
  );
}
