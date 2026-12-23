import type {ChatMessage, ContentType, Room, RoomMember, RoomState, UserSummary} from '@/apis/types';
import {db} from './db';
import type {MockContent, MockUser} from './seed';

// 시청룸은 여러 회원이 함께 쓰므로 탭마다 따로인 db 대신 localStorage에 두고 모든 탭이 같은 방을 본다.

/** connectionId가 null이면 처음부터 들어 있는 예시 참여자다. */
export type MockMember = RoomMember & {membershipId: string; connectionId: string | null};
export interface MockRoom extends Omit<RoomState, 'room' | 'members'> {
  room: Omit<Room, 'displayTitle' | 'participantCount' | 'hostWaiting'>;
  contentType: ContentType;
  members: MockMember[];
  /** 방장이 끊기기 전의 재생 상태. 돌아오면 되돌린다. */
  stateBeforeAway?: RoomState['playback']['state'];
  isClosed: boolean;
}

const STORAGE_KEY = 'mopl-mock-rooms';

export const toUserSummary = ({id, name, profileImageUrl}: MockUser): UserSummary => ({
  userId: id,
  name,
  profileImageUrl,
});

export const toChatMessage = (sender: MockUser, content: string): ChatMessage => ({
  id: crypto.randomUUID(),
  sender: toUserSummary(sender),
  content,
  createdAt: new Date().toISOString(),
});

export const createMember = (user: MockUser, role: RoomMember['role'], connectionId: string | null): MockMember => ({
  user: toUserSummary(user),
  role,
  state: 'CONNECTED',
  joinedAt: new Date().toISOString(),
  membershipId: crypto.randomUUID(),
  connectionId,
});

export function createRoom(content: MockContent, title: string | null, host: MockMember): MockRoom {
  const now = new Date().toISOString();
  return {
    room: {
      id: crypto.randomUUID(),
      contentId: content.id,
      contentTitle: content.title,
      thumbnailUrl: content.thumbnailUrl,
      title,
      host: host.user,
      createdAt: now,
    },
    contentType: content.type,
    members: [host],
    queue: [],
    playback: {itemId: null, state: 'EMPTY', positionMs: 0, changedAt: now, serverTime: now},
    version: 1,
    returnDeadline: null,
    isClosed: false,
  };
}

/** 와이어프레임에 있는 방 두 개. [작품 번호, 제목, 참여자 번호(첫 번째가 방장)] */
const ROOMS: [number, string | null, number[]][] = [
  [0, '조용히 보는 방', [2, 3]],
  [4, null, [4]],
];

const createSeedRooms = () =>
  ROOMS.map(([content, title, users]) => {
    const members = users.map((user, i) => createMember(db.users[user]!, i ? 'VIEWER' : 'HOST', null));
    return {...createRoom(db.contents[content]!, title, members[0]!), members};
  });

export function loadRooms(): MockRoom[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);
  const rooms = createSeedRooms();
  saveRooms(rooms);
  return rooms;
}

export const saveRooms = (rooms: MockRoom[]) => localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));

export const findOpenRooms = () => loadRooms().filter(({isClosed}) => !isClosed);

/** 회원이 참여 중인 방과 참여 정보 */
export function findWatching(userId: string) {
  for (const room of findOpenRooms()) {
    const member = room.members.find(({user}) => user.userId === userId);
    if (member) return {room, member};
  }
  return undefined;
}

export const countWatchers = (contentId: string) =>
  findOpenRooms()
    .filter(({room}) => room.contentId === contentId)
    .reduce((count, {members}) => count + members.length, 0);

export const toRoomDto = ({room, members, returnDeadline}: MockRoom): Room => ({
  ...room,
  displayTitle: room.title ?? `${room.contentTitle} 같이 보기`,
  participantCount: members.length,
  hostWaiting: returnDeadline !== null,
});

export const toMemberDtos = ({members}: MockRoom): RoomMember[] =>
  members.map(({membershipId, connectionId, ...member}) => member);

export function toRoomState(mockRoom: MockRoom): RoomState {
  const {queue, playback, version, returnDeadline} = mockRoom;
  return {
    room: toRoomDto(mockRoom),
    members: toMemberDtos(mockRoom),
    queue,
    playback: {...playback, serverTime: new Date().toISOString()},
    version,
    returnDeadline,
  };
}
