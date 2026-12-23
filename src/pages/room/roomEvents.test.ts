import {expect, test} from 'vitest';
import {createMember, loadRooms, toRoomState} from '@/mocks/rooms';
import {db} from '@/mocks/db';
import {applyRoomEvent, type RoomEvent} from './roomEvents';

const createState = () => ({...toRoomState(loadRooms()[0]!), version: 5, clockOffsetMs: 0});
const membersEvent = (version: number): RoomEvent => ({
  type: 'MEMBERS',
  roomId: 'room',
  version,
  payload: [createMember(db.users[0]!, 'HOST', null)],
});

test('다음 버전의 이벤트만 반영하고, 버전이 비면 다시 조회하게 한다', () => {
  const state = createState();
  expect(applyRoomEvent(state, membersEvent(5))).toBe(state);
  expect(applyRoomEvent(state, membersEvent(6))).toMatchObject({version: 6, members: [{user: {name: '지수'}}]});
  expect(applyRoomEvent(state, membersEvent(7))).toBeNull();
});
