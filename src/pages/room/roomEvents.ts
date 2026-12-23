import {getClockOffset, type RoomSnapshot, toSnapshot} from '@/apis/rooms';
import type {Playback, PlaylistItemDto, RoomMember, RoomState} from '@/apis/types';

/** /sub/rooms/{roomId}/events로 오는 이벤트 */
export type RoomEvent = {roomId: string; version: number} & (
  | {type: 'MEMBERS'; payload: RoomMember[]}
  | {type: 'QUEUE'; payload: {queue: PlaylistItemDto[]; playback: Playback}}
  | {type: 'PLAYBACK'; payload: Playback; commandId?: string}
  | {type: 'HOST_AWAY' | 'HOST_BACK'; payload: RoomState}
  | {type: 'CLOSED'; payload: {reason: string; closedAt: string}}
);

/**
 * 이벤트를 방 상태에 반영한다. 이미 반영한 버전이면 상태를 그대로 돌려준다.
 * 버전이 비었거나 모르는 이벤트면 null을 돌려준다. 이때는 방 상태를 다시 조회해야 한다.
 */
export function applyRoomEvent(state: RoomSnapshot, event: RoomEvent): RoomSnapshot | null {
  const {version} = event;
  if (version <= state.version) return state;
  if (version > state.version + 1) return null;
  switch (event.type) {
    case 'MEMBERS':
      return {...state, version, members: event.payload};
    case 'QUEUE': {
      const {queue, playback} = event.payload;
      return {...state, version, queue, playback, clockOffsetMs: getClockOffset(playback)};
    }
    case 'PLAYBACK':
      return {...state, version, playback: event.payload, clockOffsetMs: getClockOffset(event.payload)};
    case 'HOST_AWAY':
    case 'HOST_BACK':
      return {...toSnapshot(event.payload), version};
    default:
      return null;
  }
}
