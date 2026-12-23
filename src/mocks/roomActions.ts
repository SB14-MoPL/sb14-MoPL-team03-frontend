import {broadcast} from './realtime/stompServer';
import {findOpenRooms, findWatching, loadRooms, type MockMember, type MockRoom, saveRooms, toMemberDtos} from './rooms';

// 방을 바꾸고 참여자에게 이벤트를 보낸다. HTTP 핸들러와 STOMP 채널이 함께 쓴다.

/** 방을 고쳐 저장하고 이벤트를 보낸다. change는 이벤트의 payload를 돌려준다. */
export function changeRoom(roomId: string, type: string, change: (room: MockRoom) => unknown) {
  const rooms = loadRooms();
  const room = rooms.find(candidate => candidate.room.id === roomId)!;
  const payload = change(room);
  room.version += 1;
  saveRooms(rooms);
  broadcast({destination: `/sub/rooms/${roomId}/events`, body: {type, roomId, version: room.version, payload}});
  return room;
}

export const addMember = (roomId: string, member: MockMember) =>
  changeRoom(roomId, 'MEMBERS', room => {
    room.members.push(member);
    return toMemberDtos(room);
  });

export const closeRoom = (roomId: string, reason: string) =>
  changeRoom(roomId, 'CLOSED', room => {
    room.isClosed = true;
    room.members = [];
    return {reason, closedAt: new Date().toISOString()};
  });

/** 방장이 나가면 방이 끝난다. */
export function removeMember(roomId: string, member: MockMember, closeReason: string) {
  if (member.role === 'HOST') return closeRoom(roomId, closeReason);
  return changeRoom(roomId, 'MEMBERS', room => {
    room.members = room.members.filter(({membershipId}) => membershipId !== member.membershipId);
    return toMemberDtos(room);
  });
}

export function leaveOnSignOut(userId: string) {
  const watching = findWatching(userId);
  if (watching) removeMember(watching.room.room.id, watching.member, 'HOST_SIGNED_OUT');
}

export function handleDisconnect(connectionId: string) {
  for (const {room, members} of findOpenRooms()) {
    const member = members.find(candidate => candidate.connectionId === connectionId);
    if (member) removeMember(room.id, member, 'HOST_DISCONNECTED');
  }
}

/**
 * 창을 닫거나 새로고침하면 그 창의 Mock 서버도 함께 사라져 퇴장을 처리하지 못한다.
 * 창이 사라지면 브라우저가 풀어 주는 잠금을 연결마다 잡아 두고, 남은 창이 풀린 연결을 찾아 퇴장시킨다.
 */
const releases = new Map<string, () => void>();

export async function holdConnection(connectionId: string) {
  if (!navigator.locks || releases.has(connectionId)) return; // jsdom에는 navigator.locks가 없다.
  await new Promise<void>(resolve => {
    void navigator.locks.request(connectionId, () => {
      resolve();
      return new Promise<void>(release => releases.set(connectionId, release));
    });
  });
}

export function releaseConnection(connectionId: string) {
  releases.get(connectionId)?.();
  releases.delete(connectionId);
}

/** 사라진 창의 참여자를 퇴장시킨다. */
export async function sweepRooms() {
  if (!navigator.locks) return;
  // 잠금보다 방을 먼저 읽어야 그사이 들어온 참여자를 사라졌다고 보지 않는다.
  const connectionIds = findOpenRooms().flatMap(({members}) => members.map(({connectionId}) => connectionId));
  const {held = []} = await navigator.locks.query();
  const alive = new Set(held.map(({name}) => name));
  for (const connectionId of connectionIds) {
    if (connectionId && !alive.has(connectionId)) handleDisconnect(connectionId);
  }
}
