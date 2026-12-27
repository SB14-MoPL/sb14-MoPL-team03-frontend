import {useQueryClient} from '@tanstack/react-query';
import {useEffect, useRef, useState} from 'react';
import {toast} from 'sonner';
import {roomStateKey, type RoomSnapshot} from '@/apis/rooms';
import type {Playback, PlaybackCommand} from '@/apis/types';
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

type Command = Parameters<SendCommand>[0];

interface PendingCommand {
  commandId: string;
  timer: ReturnType<typeof setTimeout>;
  command: Command;
  /** 보낼 때의 재생. 재생하거나 옮길 때마다 changedAt이 바뀐다. */
  playback: Playback;
  isRetry: boolean;
}

/** 이만큼 응답이 없으면 놓친 것으로 보고 방 상태를 다시 조회한다. */
const RESPONSE_TIMEOUT_MS = 5_000;

/** 방장의 재생 명령. 화면은 서버가 보낸 이벤트를 받은 뒤에 바뀐다. */
export function usePlaybackControl(membership: Membership) {
  const queryClient = useQueryClient();
  const queryKey = roomStateKey(membership);
  /** 응답을 기다리는 명령. 그동안 또 보내면 오래된 버전으로 거절되므로 조작을 막는다. */
  const pendingRef = useRef<PendingCommand>(null);
  const [isSending, setIsSending] = useState(false);
  /** 거절됐거나 응답이 없었던 명령의 수. 바뀌면 방장의 플레이어를 방의 상태로 되돌린다. */
  const [failureCount, setFailureCount] = useState(0);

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
  const reloadAndSettle = async (commandId: string | undefined, isFailed = true) => {
    await queryClient.invalidateQueries({queryKey});
    // 조회하는 사이 응답이 와서 풀렸으면 성공한 명령이다.
    if (!commandId || !isResponse(commandId)) return;
    settle(commandId);
    if (isFailed) setFailureCount(count => count + 1);
  };

  const sendCommand = (command: Command, isRetry: boolean) => {
    const current = queryClient.getQueryData<RoomSnapshot>(queryKey);
    if (pendingRef.current || !current) return false;
    const commandId = crypto.randomUUID();
    const request: PlaybackCommand = {commandId, expectedVersion: current.version, ...command};
    if (!publish(`/pub/rooms/${membership.roomId}/playback`, request)) return false;
    const timer = setTimeout(() => void reloadAndSettle(commandId), RESPONSE_TIMEOUT_MS);
    pendingRef.current = {commandId, timer, command, playback: current.playback, isRetry};
    setIsSending(true);
    return true;
  };

  /**
   * 영상이 끝난 순간 참여자가 드나들면 ENDED가 오래된 버전으로 거절된다. 눌러서 보낸 명령이 아니라 다시 누를 수 없으므로,
   * 다시 조회한 뒤에도 같은 재생이 이어지고 있으면 한 번만 더 보낸다.
   */
  const retryEnded = async ({commandId, command, playback}: PendingCommand) => {
    await reloadAndSettle(commandId, false);
    const latest = queryClient.getQueryData<RoomSnapshot>(queryKey)?.playback;
    if (latest?.state === 'PLAYING' && latest.changedAt === playback.changedAt) sendCommand(command, true);
  };

  useSubscription<ControlError>(ROOM_CONTROL, ({commandId, code, message}) => {
    if (!code) return;
    // 기다리기를 그만둔 앞 명령의 늦은 오류다. 상태는 그때 다시 조회했다.
    if (commandId && !isResponse(commandId)) return;
    const pending = pendingRef.current;
    if (pending?.command.action === 'ENDED' && code === 'STALE_VERSION' && !pending.isRetry) {
      void retryEnded(pending);
      return;
    }
    toast.error(message || '요청을 처리하지 못했습니다. 다시 시도해 주세요.');
    void reloadAndSettle(pending?.commandId);
  });

  const send: SendCommand = command => sendCommand(command, false);

  return {send, isSending, failureCount, settle};
}
