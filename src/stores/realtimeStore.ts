import {create} from 'zustand';

interface RealtimeState {
  /** WebSocket 상태. reconnecting: 끊겨서 다시 연결하는 중 */
  status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
  /** 서버가 이 창에 준 연결 ID. 다시 연결하면 바뀐다. 시청룸을 만들거나 입장할 때 보낸다. */
  connectionId: string | null;
}

/** 값은 src/realtime이 바꾼다. 화면에서는 읽기만 한다. */
export const useRealtimeStore = create<RealtimeState>(() => ({status: 'disconnected', connectionId: null}));
