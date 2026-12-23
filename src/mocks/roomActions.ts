import type {Playback, PlaybackCommand, VideoDto} from '@/apis/types';
import {getPositionMs} from '@/pages/room/playback';
import {broadcast} from './realtime/stompServer';
import {
  findOpenRooms,
  findWatching,
  loadRooms,
  type MockMember,
  type MockRoom,
  saveRooms,
  toMemberDtos,
  toRoomState,
} from './rooms';

// 방을 바꾸고 참여자에게 이벤트를 보낸다. HTTP 핸들러와 STOMP 채널이 함께 쓴다.

/** 방을 고쳐 저장하고 이벤트를 보낸다. change는 이벤트의 payload를 돌려준다. */
export function changeRoom(roomId: string, type: string, change: (room: MockRoom) => unknown, extra = {}) {
  const rooms = loadRooms();
  const room = rooms.find(candidate => candidate.room.id === roomId)!;
  const payload = change(room);
  room.version += 1;
  saveRooms(rooms);
  broadcast({
    destination: `/sub/rooms/${roomId}/events`,
    body: {type, roomId, version: room.version, payload, ...extra},
  });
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

const stamp = (playback: Pick<Playback, 'itemId' | 'state' | 'positionMs'>): Playback => {
  const now = new Date().toISOString();
  return {...playback, changedAt: now, serverTime: now};
};

/** 영상을 고르면 멈춘 상태로 준비한다. */
const select = (itemId: string | undefined) =>
  stamp(itemId ? {itemId, state: 'PAUSED', positionMs: 0} : {itemId: null, state: 'EMPTY', positionMs: 0});

/** 방의 영상 목록을 바꾼다. 고른 영상이 없으면 첫 영상을 준비한다. */
export const changeQueue = (roomId: string, change: (queue: MockRoom['queue']) => MockRoom['queue']) =>
  changeRoom(roomId, 'QUEUE', room => {
    room.queue = change(room.queue).map((item, i) => ({...item, position: i + 1}));
    if (!room.queue.some(({id}) => id === room.playback.itemId)) room.playback = select(room.queue[0]?.id);
    else room.playback.serverTime = new Date().toISOString();
    return {queue: room.queue, playback: room.playback};
  });

export const toQueueItem = (video: VideoDto) => ({id: crypto.randomUUID(), position: 0, video});

const getDurationMs = ({queue, playback}: MockRoom) =>
  (queue.find(({id}) => id === playback.itemId)?.video.durationSeconds ?? 0) * 1000;

/** 명령을 반영한 재생 상태. 지금 할 수 없는 명령이면 undefined다. */
function runCommand(room: MockRoom, {action, itemId, positionMs}: PlaybackCommand) {
  const {queue, playback} = room;
  const index = queue.findIndex(({id}) => id === playback.itemId);
  const durationMs = getDurationMs(room);
  const current = getPositionMs(playback, durationMs, Date.now());
  const selected = {itemId: playback.itemId, state: playback.state, positionMs: current};
  const target = {SELECT: queue.find(({id}) => id === itemId), PREVIOUS: queue[index - 1], NEXT: queue[index + 1]};
  if (action === 'SELECT' || action === 'PREVIOUS' || action === 'NEXT') {
    return target[action] && select(target[action].id);
  }
  if (index === -1) return undefined;
  switch (action) {
    case 'PLAY':
    case 'RESUME':
      return stamp({...selected, state: 'PLAYING', positionMs: playback.state === 'ENDED' ? 0 : current});
    case 'PAUSE':
      return stamp({...selected, state: 'PAUSED'});
    case 'ENDED':
      return stamp({...selected, state: 'ENDED', positionMs: durationMs});
    case 'SEEK':
      if (positionMs === undefined) return undefined;
      return stamp({...selected, positionMs: Math.min(positionMs, durationMs)});
  }
}

/** 재생 명령을 처리한다. 거절하면 오류를 돌려준다. */
export function controlPlayback(roomId: string, connectionId: string, command: PlaybackCommand) {
  const room = loadRooms().find(candidate => candidate.room.id === roomId);
  const reject = (code: string, message: string) => ({
    commandId: command.commandId,
    code,
    message,
    version: room?.version ?? 0,
  });
  if (!room || room.isClosed) return reject('ROOM_CLOSED', '종료된 시청룸입니다.');
  const member = room.members.find(candidate => candidate.connectionId === connectionId);
  if (!member) return reject('NOT_MEMBER', '시청룸에 참여하고 있지 않습니다.');
  if (member.role !== 'HOST') return reject('NOT_HOST', '방장만 조작할 수 있습니다.');
  if (command.expectedVersion !== room.version) {
    return reject('STALE_VERSION', '그사이 방 상태가 바뀌었습니다. 다시 시도해 주세요.');
  }
  const playback = runCommand(room, command);
  if (!playback) return reject('INVALID_PAYLOAD', '올바른 요청이 아닙니다.');
  changeRoom(roomId, 'PLAYBACK', target => (target.playback = playback), {commandId: command.commandId});
  return undefined;
}

/** 로그인이 풀린 회원을 방에서 내보낸다. 방장이면 방이 끝난다. */
export function leaveRoom(userId: string, closeReason: string) {
  const watching = findWatching(userId);
  if (watching) removeMember(watching.room.room.id, watching.member, closeReason);
}

const HOST_WAIT_MS = 30_000;

/** 방장이 끊기면 영상을 멈추고 30초 동안 기다린다. */
const waitForHost = (roomId: string) =>
  changeRoom(roomId, 'HOST_AWAY', room => {
    const durationMs = getDurationMs(room);
    room.stateBeforeAway = room.playback.state;
    room.playback = stamp({
      itemId: room.playback.itemId,
      state: 'WAITING',
      positionMs: getPositionMs(room.playback, durationMs, Date.now()),
    });
    room.returnDeadline = new Date(Date.now() + HOST_WAIT_MS).toISOString();
    Object.assign(
      room.members.find(({role}) => role === 'HOST')!,
      {state: 'WAITING', connectionId: null},
    );
    return {...toRoomState(room), version: room.version + 1};
  });

/** 기다리던 방장이 돌아왔다. 재생 중이었으면 끊긴 위치부터 이어진다. */
export function returnHost(roomId: string, connectionId: string) {
  const membershipId = crypto.randomUUID();
  const room = changeRoom(roomId, 'HOST_BACK', target => {
    const {itemId, positionMs} = target.playback;
    target.playback = stamp({itemId, state: target.stateBeforeAway!, positionMs});
    target.returnDeadline = null;
    const host = target.members.find(({role}) => role === 'HOST')!;
    Object.assign(host, {state: 'CONNECTED', connectionId, membershipId});
    return {...toRoomState(target), version: target.version + 1};
  });
  return {room, host: room.members.find(member => member.membershipId === membershipId)!};
}

/** 참여자는 바로 퇴장하고, 방장은 기다린다. */
export function handleDisconnect(connectionId: string) {
  for (const {room, members} of findOpenRooms()) {
    const member = members.find(candidate => candidate.connectionId === connectionId);
    if (member?.role === 'HOST') waitForHost(room.id);
    else if (member) removeMember(room.id, member, '');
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

/** 방장이 30초 안에 돌아오지 않은 방을 끝내고, 사라진 창의 참여자를 퇴장시킨다. */
export async function sweepRooms() {
  for (const {room, returnDeadline} of findOpenRooms()) {
    if (returnDeadline && Date.parse(returnDeadline) <= Date.now()) closeRoom(room.id, 'HOST_TIMEOUT');
  }
  if (!navigator.locks) return;
  // 잠금보다 방을 먼저 읽어야 그사이 들어온 참여자를 사라졌다고 보지 않는다.
  const connectionIds = findOpenRooms().flatMap(({members}) => members.map(({connectionId}) => connectionId));
  const {held = []} = await navigator.locks.query();
  const alive = new Set(held.map(({name}) => name));
  for (const connectionId of connectionIds) {
    if (connectionId && !alive.has(connectionId)) handleDisconnect(connectionId);
  }
}
