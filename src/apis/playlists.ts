import {useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient} from '@tanstack/react-query';
import {client, getErrorStatus} from './client';
import {cursorPaging, useForgetPreviousFilters} from './cursor';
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

/** 플레이리스트 탭의 작품 목록과 작품별 묶음 */
const TAB_KEY = ['playlists', 'tab'];

/** 작품별로 묶은 플레이리스트. 묶음마다 처음 5개가 들어 있다. */
export function usePlaylistGroups(filter: PlaylistsFilter) {
  const query = useInfiniteQuery({
    queryKey: [...TAB_KEY, 'groups', filter],
    queryFn: async ({pageParam, signal}) => {
      const params: FindPlaylistsQuery = {...filter, ...pageParam, limit: 4};
      return (await client.get<CursorResponseGroup>('/api/playlists', {params, signal})).data;
    },
    ...cursorPaging,
  });
  useForgetPreviousFilters(TAB_KEY, filter);
  return query;
}

/** 묶음 하나를 이어서 불러온다. 처음 5개는 묶음 목록에서 받은 것을 그대로 쓴다. */
export function useGroupPlaylists(group: PlaylistGroupDto, filter: PlaylistsFilter, groupUpdatedAt: number) {
  const {keywordLike, sortBy, sortDirection} = filter;
  return useInfiniteQuery({
    queryKey: [...TAB_KEY, 'group', group.content.id, filter],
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

const CONTENT_KEY = ['playlists', 'content'];

/** 작품 하나에 연결된 플레이리스트. 작품 상세(DETAIL)와 시청룸(ROOM)이 함께 쓰고, 제목과 작성자로 찾는다. */
export function useContentPlaylists(
  contentId: string,
  filter: Pick<FindContentPlaylistsQuery, 'view' | 'keywordLike' | 'sortBy' | 'sortDirection'>,
) {
  const query = useInfiniteQuery({
    queryKey: [...CONTENT_KEY, contentId, filter],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentPlaylistsQuery = {...filter, ...pageParam, limit: 5};
      const path = `/api/contents/${contentId}/playlists`;
      return (await client.get<CursorResponsePlaylistCard>(path, {params, signal})).data;
    },
    ...cursorPaging,
  });
  useForgetPreviousFilters(CONTENT_KEY, filter);
  return query;
}

/** 검색과 상관없이 작품에 연결된 플레이리스트의 전체 개수. 검색한 응답의 totalCount는 결과 수라서 따로 읽는다. */
export function useContentPlaylistCount(contentId: string) {
  return useQuery({
    queryKey: ['playlists', 'content-count', contentId],
    queryFn: async ({signal}) => {
      const params: FindContentPlaylistsQuery = {view: 'DETAIL', limit: 1, sortDirection: 'DESCENDING'};
      const path = `/api/contents/${contentId}/playlists`;
      return (await client.get<CursorResponsePlaylistCard>(path, {params, signal})).data.totalCount;
    },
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

const addPlaylistItem = async (playlistId: string, url: string) =>
  (await client.post<PlaylistItemDto>(`/api/playlists/${playlistId}/items`, {url})).data;

/** 로그인, 권한, 플레이리스트, 연결의 문제라 다음 링크를 보내도 똑같이 실패하는지. 링크 하나의 문제면 false다. */
function isFailedForAll(error: unknown) {
  const status = getErrorStatus(error);
  return status === undefined || [401, 403, 404].includes(status);
}

interface CreatePlaylistVariables extends Omit<PlaylistCreateRequest, 'url'> {
  /** 영상 링크. 한 개 이상이고, 적은 순서대로 들어간다. */
  urls: [string, ...string[]];
}

/**
 * 만들기 API는 영상을 하나만 받으므로 첫 영상으로 만든 뒤 나머지를 차례로 추가한다.
 * 만든 뒤에 추가하지 못한 영상은 오류로 던지지 않고 failedUrls로 알린다. 다시 만들면 플레이리스트가 두 개가 된다.
 */
export function useCreatePlaylist() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePlaylists();
  return useMutation({
    mutationFn: async ({urls: [url, ...restUrls], ...rest}: CreatePlaylistVariables) => {
      const request: PlaylistCreateRequest = {...rest, url};
      const {data: playlist} = await client.post<PlaylistDto>('/api/playlists', request);
      const failedUrls: string[] = [];
      for (const [i, restUrl] of restUrls.entries()) {
        try {
          await addPlaylistItem(playlist.id, restUrl);
        } catch (error) {
          if (isFailedForAll(error)) {
            failedUrls.push(...restUrls.slice(i));
            break;
          }
          failedUrls.push(restUrl);
        }
      }
      return {playlist, failedUrls};
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['profiles']}); // 프로필에 보이는 플레이리스트 수
      return invalidate();
    },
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
    onSuccess: () => {
      void queryClient.invalidateQueries({queryKey: ['profiles']});
      return queryClient.invalidateQueries({queryKey: ['playlists'], refetchType: 'none'});
    },
  });
}

export function useAddPlaylistItem(playlistId: string) {
  return useMutation({
    mutationFn: (url: string) => addPlaylistItem(playlistId, url),
    onSuccess: useInvalidatePlaylists(),
  });
}

export function useRemovePlaylistItem(playlistId: string) {
  return useMutation({
    mutationFn: (itemId: string) => client.delete(`/api/playlists/${playlistId}/items/${itemId}`),
    onSuccess: useInvalidatePlaylists(),
  });
}

/** 내 반응이나 구독의 새 값. 반응이 null이면 취소한다. */
type MyPlaylistChange = {myReaction: ReactionKind | null} | {subscribedByMe: boolean};

function sendMyChange(playlistId: string, change: MyPlaylistChange) {
  const path = `/api/playlists/${playlistId}`;
  if ('subscribedByMe' in change) {
    return change.subscribedByMe ? client.post(`${path}/subscription`) : client.delete(`${path}/subscription`);
  }
  const kind = change.myReaction;
  return kind ? client.put(`${path}/reaction`, {kind}) : client.delete(`${path}/reaction`);
}

/** 바꾼 값과 그에 맞는 숫자를 채운다. 이미 반영된 변경을 다시 넣어도 결과가 같다. */
function applyMyChange(playlist: PlaylistDto, change: MyPlaylistChange): PlaylistDto {
  if ('subscribedByMe' in change) {
    const {subscribedByMe} = change;
    const subscriberCount = playlist.subscriberCount + Number(subscribedByMe) - Number(playlist.subscribedByMe);
    return {...playlist, subscribedByMe, subscriberCount};
  }
  const kind = change.myReaction;
  const previous = playlist.myReaction?.kind;
  const difference = (target: ReactionKind) => Number(kind === target) - Number(previous === target);
  return {
    ...playlist,
    myReaction: kind && {kind},
    likeCount: playlist.likeCount + difference('LIKE'),
    dislikeCount: playlist.dislikeCount + difference('DISLIKE'),
  };
}

/**
 * 반응과 구독은 응답을 기다리지 않고 화면부터 바꾼다.
 * 아직 보내는 중인 변경은 캐시에 넣지 않고 겹쳐서 보여주므로, 실패하면 그 변경만 저절로 빠진다.
 * 요청은 누른 순서대로 하나씩 보내고, 마지막 요청이 끝나면 서버 값으로 맞춘다.
 */
export function useMyPlaylistChange(saved: PlaylistDto) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidatePlaylists();
  const mutationKey = ['playlists', 'my-change', saved.id];
  const {mutateAsync} = useMutation({
    mutationKey,
    scope: {id: mutationKey.join('/')},
    mutationFn: (change: MyPlaylistChange) => sendMyChange(saved.id, change),
    onSuccess: async (_, change) => {
      const queryKey = ['playlists', 'detail', saved.id];
      // 바뀌기 전에 시작한 조회가 늦게 도착해 덮어쓰지 않게 한다.
      await queryClient.cancelQueries({queryKey});
      queryClient.setQueryData<PlaylistDto>(queryKey, playlist => playlist && applyMyChange(playlist, change));
    },
    onSettled: () => {
      if (queryClient.isMutating({mutationKey}) === 1) void invalidate();
    },
  });
  const pending = useMutationState({
    filters: {mutationKey, status: 'pending'},
    select: mutation => mutation.state.variables as MyPlaylistChange,
  });
  return {playlist: pending.reduce(applyMyChange, saved), change: mutateAsync};
}
