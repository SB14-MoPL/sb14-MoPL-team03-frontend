import type {PlaybackCommand} from '@/apis/types';
import {controlPlayback, handleDisconnect, releaseConnection} from '../../roomActions';
import {findOpenRooms, toChatMessage} from '../../rooms';
import {onDisconnect, onPublish, onSubscribe} from '../channel';
import {broadcast} from '../stompServer';

/** 참여할 때 쓴 연결만 방의 채널을 쓸 수 있다. */
const isMember = (connectionId: string, roomId: string | undefined) =>
  findOpenRooms().some(
    ({room, members}) => room.id === roomId && members.some(member => member.connectionId === connectionId),
  );

export const roomChannels = [
  onSubscribe('/sub/rooms/:roomId/events', ({connection, params}) => isMember(connection.connectionId, params.roomId)),
  onPublish<PlaybackCommand>('/pub/rooms/:roomId/playback', ({connection, params, body}) => {
    const error = controlPlayback(params.roomId!, connection.connectionId, body);
    if (error) connection.send('/user/queue/room-control', error);
  }),
  onSubscribe('/sub/rooms/:roomId/chat', ({connection, params}) => isMember(connection.connectionId, params.roomId)),
  onPublish<{content: string}>('/pub/rooms/:roomId/chat', ({connection, params, body}) => {
    if (!isMember(connection.connectionId, params.roomId)) return;
    broadcast({destination: `/sub/rooms/${params.roomId}/chat`, body: toChatMessage(connection.user, body.content)});
  }),
  onDisconnect(({connectionId}) => {
    handleDisconnect(connectionId);
    releaseConnection(connectionId);
  }),
];
