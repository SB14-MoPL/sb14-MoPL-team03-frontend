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

/** 이 창에서 방장으로 연 시청룸 */
interface HostedRoom {
  roomId: string;
  userId: string;
}

interface RoomStoreState {
  membership: Membership | null;
  /** 새로고침하거나 연결이 끊겼을 때 자동으로 돌아갈 방. 방이 끝나면 지운다. */
  hostedRoom: HostedRoom | null;
}

// 새로고침해도 돌아갈 수 있도록 탭이 열려 있는 동안 sessionStorage에 둔다.
const HOSTED_ROOM_KEY = 'mopl-hosted-room';

function loadHostedRoom(): HostedRoom | null {
  const saved = sessionStorage.getItem(HOSTED_ROOM_KEY);
  return saved ? (JSON.parse(saved) as HostedRoom) : null;
}

/** 이 창에서 참여 중인 시청룸. 방의 상태는 useRoomState로 읽는다. */
export const useRoomStore = create<RoomStoreState>(() => ({membership: null, hostedRoom: loadHostedRoom()}));

export const setMembership = (membership: Membership | null) => useRoomStore.setState({membership});

export function setHostedRoom(hostedRoom: HostedRoom | null) {
  if (hostedRoom) sessionStorage.setItem(HOSTED_ROOM_KEY, JSON.stringify(hostedRoom));
  else sessionStorage.removeItem(HOSTED_ROOM_KEY);
  useRoomStore.setState({hostedRoom});
}

// 로그아웃하면 서버가 방에서 내보내므로 여기서도 함께 지운다.
useAuthStore.subscribe((state, previous) => {
  if (state.sessionId !== previous.sessionId) setMembership(null);
  // 새로고침한 직후 로그인을 확인하는 동안에는 회원이 없다. 이때는 지우지 않는다.
  if (previous.user && state.user?.id !== previous.user.id) setHostedRoom(null);
});

/** 지금 연결로 참여 중인 시청룸. 연결이 끊겼으면 null이다. */
export function useMembership() {
  const membership = useRoomStore(state => state.membership);
  const connectionId = useRealtimeStore(state => state.connectionId);
  return membership?.connectionId === connectionId ? membership : null;
}
