import {create} from 'zustand';
import {useAuthStore} from './authStore';
import {useRealtimeStore} from './realtimeStore';

export interface Membership {
  roomId: string;
  /** 입장할 때 서버가 준 참여 ID. 방 API에 X-Membership-Id 헤더로 보낸다. */
  membershipId: string;
  /** 입장할 때 쓴 연결 ID. 참여는 이 연결에 묶여 있어 연결이 바뀌면 끝난다. */
  connectionId: string;
}

interface RoomStoreState {
  membership: Membership | null;
}

/** 이 창에서 참여 중인 시청룸. 방의 상태는 useRoomState로 읽는다. */
export const useRoomStore = create<RoomStoreState>(() => ({membership: null}));

export const setMembership = (membership: Membership | null) => useRoomStore.setState({membership});

// 로그아웃하면 서버가 방에서 내보내므로 여기서도 함께 지운다.
useAuthStore.subscribe((state, previous) => {
  if (state.sessionId !== previous.sessionId) setMembership(null);
});

/** 지금 연결로 참여 중인 시청룸. 연결이 끊겼으면 null이다. */
export function useMembership() {
  const membership = useRoomStore(state => state.membership);
  const connectionId = useRealtimeStore(state => state.connectionId);
  return membership?.connectionId === connectionId ? membership : null;
}
