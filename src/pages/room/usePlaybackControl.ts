import {useQueryClient} from '@tanstack/react-query';
import {useState} from 'react';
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

export type SendCommand = (command: Pick<PlaybackCommand, 'action' | 'itemId' | 'positionMs'>) => void;

/** 방장의 재생 명령. 화면은 서버가 보낸 이벤트를 받은 뒤에 바뀐다. */
export function usePlaybackControl(membership: Membership, version: number | undefined) {
  const queryClient = useQueryClient();
  /** 명령을 보낸 때의 방 버전. 버전이 오르기 전에 또 보내면 오래된 명령으로 거절된다. */
  const [sentVersion, setSentVersion] = useState<number>();

  useSubscription<ControlError>(ROOM_CONTROL, error => {
    if (!error.code) return;
    setSentVersion(undefined);
    toast.error(error.message || '요청을 처리하지 못했습니다. 다시 시도해 주세요.');
    void queryClient.invalidateQueries({queryKey: roomStateKey(membership)});
  });

  const isSending = sentVersion !== undefined && sentVersion === version;
  const send: SendCommand = command => {
    const current = queryClient.getQueryData<RoomSnapshot>(roomStateKey(membership));
    if (isSending || !current) return;
    const request: PlaybackCommand = {commandId: crypto.randomUUID(), expectedVersion: current.version, ...command};
    if (publish(`/pub/rooms/${membership.roomId}/playback`, request)) setSentVersion(current.version);
  };
  return {send, isSending};
}
