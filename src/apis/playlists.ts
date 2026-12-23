import {useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging, useForgetPreviousFilters} from './cursor';
import type {
  CursorResponseGroup,
  CursorResponsePlaylistCard,
  FindContentPlaylistsQuery,
  FindPlaylistsQuery,
  PlaylistCreateRequest,
  PlaylistDto,
  PlaylistGroupDto,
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
