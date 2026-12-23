import {handleDisconnect, releaseConnection} from '../../roomActions';
import {findOpenRooms} from '../../rooms';
import {onDisconnect, onSubscribe} from '../channel';

/** 참여할 때 쓴 연결만 방의 채널을 쓸 수 있다. */
const isMember = (connectionId: string, roomId: string | undefined) =>
  findOpenRooms().some(
    ({room, members}) => room.id === roomId && members.some(member => member.connectionId === connectionId),
  );

export const roomChannels = [
  onSubscribe('/sub/rooms/:roomId/events', ({connection, params}) => isMember(connection.connectionId, params.roomId)),
  onDisconnect(({connectionId}) => {
    handleDisconnect(connectionId);
    releaseConnection(connectionId);
  }),
];
