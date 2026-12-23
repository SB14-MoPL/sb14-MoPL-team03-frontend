import {useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';
import {toast} from 'sonner';
import {roomStateKey, type RoomSnapshot} from '@/apis/rooms';
import type {PlaybackCommand} from '@/apis/types';
import {useSubscription} from '@/realtime/hooks';
import {publish, ROOM_CONTROL} from '@/realtime/realtimeClient';
import type {Membership} from '@/stores/roomStore';

/** 실패한 명령의 오류. 연결 ID를 알리는 메시지도 같은 채널로 온다. */
interface ControlError {
  commandId?: string;
  code?: string;
  message?: string;
}

/** 보냈으면 true, 앞 명령의 응답을 기다리는 중이거나 연결이 없어 보내지 못했으면 false */
export type SendCommand = (command: Pick<PlaybackCommand, 'action' | 'itemId' | 'positionMs'>) => boolean;

/** 이만큼 응답이 없으면 놓친 것으로 보고 방 상태를 다시 조회한다. */
const RESPONSE_TIMEOUT_MS = 5_000;

/** 방장의 재생 명령. 화면은 서버가 보낸 이벤트를 받은 뒤에 바뀐다. */
export function usePlaybackControl(membership: Membership) {
  const queryClient = useQueryClient();
  const queryKey = roomStateKey(membership);
  /** 응답을 기다리는 명령. 그동안 또 보내면 오래된 버전으로 거절되므로 조작을 막는다. */
  const pendingRef = useRef<{commandId: string; timer: ReturnType<typeof setTimeout>}>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => () => clearTimeout(pendingRef.current?.timer), []);

  /** 기다리던 명령의 응답인지. 응답에 commandId가 없으면 지금 명령의 것으로 본다. */
  const isResponse = (commandId: string | undefined) =>
    pendingRef.current !== null && (!commandId || commandId === pendingRef.current.commandId);

  const settle = (commandId: string | undefined) => {
    if (!isResponse(commandId)) return;
    clearTimeout(pendingRef.current?.timer);
    pendingRef.current = null;
    setIsSending(false);
  };

  /** 최신 버전을 받은 뒤에 풀어야 다음 명령이 또 거절되지 않는다. 조회에 실패해도 푼다. */
  const reloadAndSettle = async (commandId: string | undefined) => {
    await queryClient.invalidateQueries({queryKey});
    if (commandId) settle(commandId);
  };

  useSubscription<ControlError>(ROOM_CONTROL, ({commandId, code, message}) => {
    if (!code) return;
    // 기다리기를 그만둔 앞 명령의 늦은 오류다. 상태는 그때 다시 조회했다.
    if (commandId && !isResponse(commandId)) return;
    toast.error(message || '요청을 처리하지 못했습니다. 다시 시도해 주세요.');
    void reloadAndSettle(pendingRef.current?.commandId);
  });

  const send: SendCommand = command => {
    const current = queryClient.getQueryData<RoomSnapshot>(queryKey);
    if (pendingRef.current || !current) return false;
    const commandId = crypto.randomUUID();
    const request: PlaybackCommand = {commandId, expectedVersion: current.version, ...command};
    if (!publish(`/pub/rooms/${membership.roomId}/playback`, request)) return false;
    pendingRef.current = {commandId, timer: setTimeout(() => void reloadAndSettle(commandId), RESPONSE_TIMEOUT_MS)};
    setIsSending(true);
    return true;
  };

  return {send, isSending, settle};
}
