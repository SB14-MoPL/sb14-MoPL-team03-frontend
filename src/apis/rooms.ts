import {type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {isAxiosError} from 'axios';
import {useNavigate} from 'react-router';
import {toast} from 'sonner';
import {useAuthStore} from '@/stores/authStore';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {type Membership, setMembership} from '@/stores/roomStore';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {
  Admission,
  CursorResponsePlaylistCard,
  CursorResponseRoom,
  FindContentPlaylistsQuery,
  FindRoomsQuery,
  Playback,
  RoomCreateRequest,
  RoomEnterRequest,
  RoomQueueAddRequest,
  RoomQueueLoadRequest,
  RoomState,
} from './types';

/** 작품 상세는 contentId로, 공개 채팅은 typeEqual로 조회한다. */
type RoomsFilter = Pick<FindRoomsQuery, 'contentId' | 'typeEqual'>;

export function useRooms(filter: RoomsFilter) {
  return useInfiniteQuery({
    queryKey: ['rooms', 'list', filter],
    queryFn: async ({pageParam, signal}) => {
      const params: FindRoomsQuery = {...filter, ...pageParam, limit: 8, sortDirection: 'DESCENDING'};
      return (await client.get<CursorResponseRoom>('/api/rooms', {params, signal})).data;
    },
    ...cursorPaging,
    // 방은 금방 열리고 닫히므로 화면을 열 때마다 다시 조회한다.
    staleTime: 0,
  });
}

/** 방의 인원이 바뀌면 방 목록, 작품의 시청 인원, 프로필의 시청 중 표시를 다시 불러온다. */
const invalidateWatching = (queryClient: QueryClient) =>
  Promise.all(
    [['rooms', 'list'], ['contents'], ['profiles']].map(queryKey => queryClient.invalidateQueries({queryKey})),
  );

export const roomStateKey = ({membershipId}: Membership) => ['rooms', 'state', membershipId];

const membershipHeaders = ({membershipId}: Membership) => ({'X-Membership-Id': membershipId});

/** 방 상태와 서버 시계의 차이. 재생 위치를 서버 시각으로 계산할 때 쓴다. */
export interface RoomSnapshot extends RoomState {
  /** 서버 시각 - 이 기기의 시각 */
  clockOffsetMs: number;
}

export const getClockOffset = ({serverTime}: Playback) => Date.parse(serverTime) - Date.now();

export const toSnapshot = (state: RoomState): RoomSnapshot => ({
  ...state,
  clockOffsetMs: getClockOffset(state.playback),
});

/** 처음 값은 입장 응답으로 채우고, 이후는 방 이벤트로 고친다. */
export function useRoomState(membership: Membership) {
  return useQuery({
    queryKey: roomStateKey(membership),
    queryFn: async ({signal}) =>
      toSnapshot(
        (
          await client.get<RoomState>(`/api/rooms/${membership.roomId}`, {
            headers: membershipHeaders(membership),
            signal,
          })
        ).data,
      ),
    staleTime: Infinity,
    // 조회하는 사이 이벤트로 더 새로워졌으면 늦게 온 응답을 버린다.
    structuralSharing: (previous, next) =>
      previous && (previous as RoomState).version > (next as RoomState).version ? previous : next,
  });
}

/** 시청룸 주소와 함께 브라우저 기록에 남기는 값. 새로고침해도 남는다. */
export interface RoomLocationState {
  isHost?: boolean;
}

/** 만들기와 입장이 함께 쓴다. 성공하면 방 화면으로 간다. */
function useAdmission<T>(request: (variables: T, connectionId: string) => Promise<Admission>) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (variables: T) => {
      const {connectionId} = useRealtimeStore.getState();
      if (!connectionId) throw new Error('실시간 연결이 없습니다.');
      return {connectionId, admission: await request(variables, connectionId)};
    },
    onSuccess: ({connectionId, admission: {membershipId, resumed, snapshot}}) => {
      const roomId = snapshot.room.id;
      const membership = {roomId, membershipId, connectionId};
      queryClient.setQueryData(roomStateKey(membership), toSnapshot(snapshot));
      setMembership(membership);
      if (resumed) toast('다시 연결됐습니다. 끊긴 위치부터 이어서 진행합니다.');
      // 방장이면 표시를 남겨, 새로고침하거나 연결이 끊겼을 때 자동으로 돌아오게 한다.
      const isHost = snapshot.room.host.userId === useAuthStore.getState().user?.id;
      navigate(`/rooms/${roomId}`, {state: {isHost} satisfies RoomLocationState});
    },
    onSettled: () => void invalidateWatching(queryClient),
  });
}

export const useCreateRoom = () =>
  useAdmission(
    async (room: Omit<RoomCreateRequest, 'connectionId'>, connectionId) =>
      (await client.post<Admission>('/api/rooms', {...room, connectionId} satisfies RoomCreateRequest)).data,
  );

export const useEnterRoom = () =>
  useAdmission(
    async (roomId: string, connectionId) =>
      (await client.post<Admission>(`/api/rooms/${roomId}/members`, {connectionId} satisfies RoomEnterRequest)).data,
  );

/** 방장이 불러올 수 있는, 같은 작품의 플레이리스트. 제목과 작성자로 찾는다. */
export function useRoomPlaylists(contentId: string, keyword: string) {
  return useInfiniteQuery({
    queryKey: ['playlists', 'room', contentId, keyword],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentPlaylistsQuery = {
        view: 'ROOM',
        keywordLike: keyword || undefined,
        ...pageParam,
        limit: 5,
        sortDirection: 'DESCENDING',
      };
      const path = `/api/contents/${contentId}/playlists`;
      return (await client.get<CursorResponsePlaylistCard>(path, {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/** 방의 영상 목록을 바꾼다. 응답이 이벤트보다 먼저 올 수 있어 응답으로도 방 상태를 고친다. */
function useChangeQueue<T>(
  membership: Membership,
  request: (variables: T, expectedVersion: number, headers: Record<string, string>) => Promise<{data: RoomState}>,
) {
  const queryClient = useQueryClient();
  const queryKey = roomStateKey(membership);
  return useMutation({
    mutationFn: async (variables: T) => {
      const {version} = queryClient.getQueryData<RoomSnapshot>(queryKey)!;
      return (await request(variables, version, membershipHeaders(membership))).data;
    },
    onSuccess: state => queryClient.setQueryData(queryKey, toSnapshot(state)),
    // 그사이 방이 바뀌어 거절됐을 수 있으므로 최신 상태를 다시 조회한다.
    onError: () => void queryClient.invalidateQueries({queryKey}),
  });
}

/** 플레이리스트의 영상으로 방의 목록을 덮어쓴다. */
export const useLoadQueue = (membership: Membership) =>
  useChangeQueue(membership, (playlistId: string, expectedVersion, headers) =>
    client.put(`/api/rooms/${membership.roomId}/queue`, {playlistId, expectedVersion} satisfies RoomQueueLoadRequest, {
      headers,
    }),
  );

export const useAddQueueItem = (membership: Membership) =>
  useChangeQueue(membership, (url: string, expectedVersion, headers) =>
    client.post(`/api/rooms/${membership.roomId}/queue/items`, {url, expectedVersion} satisfies RoomQueueAddRequest, {
      headers,
    }),
  );

export const useRemoveQueueItem = (membership: Membership) =>
  useChangeQueue(membership, (itemId: string, expectedVersion, headers) =>
    client.delete(`/api/rooms/${membership.roomId}/queue/items/${itemId}`, {headers, params: {expectedVersion}}),
  );

/** 방장이면 방을 끝내고, 참여자면 방에서 나간다. */
export function useLeaveRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({membership, isHost}: {membership: Membership; isHost: boolean}) => {
      const url = `/api/rooms/${membership.roomId}`;
      const headers = membershipHeaders(membership);
      try {
        await (isHost ? client.post(`${url}/close`, null, {headers}) : client.delete(`${url}/members/me`, {headers}));
      } catch (error) {
        // 4xx는 이미 끝났거나 나온 방이라는 뜻이므로 나간 것으로 본다.
        if (!isAxiosError(error) || !error.response || error.response.status >= 500) throw error;
      }
    },
    onSuccess: () => void invalidateWatching(queryClient),
  });
}
