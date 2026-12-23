import {act, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {broadcast, dropConnections, isSubscribed} from '@/mocks/realtime/stompServer';
import {addMember, changeQueue, handleDisconnect, returnHost, sweepRooms, toQueueItem} from '@/mocks/roomActions';
import {
  createMember,
  createRoom,
  findOpenRooms,
  findWatching,
  loadRooms,
  type MockRoom,
  saveRooms,
  toChatMessage,
} from '@/mocks/rooms';
import {renderApp, signInAs} from '@/test/renderApp';

const RECONNECT = {timeout: 4000};
const findUser = (name: string) => db.users.find(user => user.name === name)!;
const chat = () => within(screen.getByRole('log', {name: '채팅 내용'}));
const lines = () =>
  chat()
    .queryAllByRole('listitem')
    .map(item => item.textContent);

beforeEach(() => signInAs('jisu@example.com'));

/** 민지가 42초 위치에서 재생 중인 방 */
function createMinjiRoom() {
  const mockRoom = createRoom(db.contents[0]!, '민지 방', createMember(findUser('민지'), 'HOST', 'minji'));
  saveRooms([...loadRooms(), mockRoom]);
  const {id} = mockRoom.room;
  changeQueue(id, () => [toQueueItem(db.playlists[0]!.items[0]!.video)]);
  update(id, room => ({...room, playback: {...room.playback, state: 'PLAYING', positionMs: 42_000}}));
  return id;
}

function update(roomId: string, change: (room: MockRoom) => MockRoom) {
  saveRooms(loadRooms().map(room => (room.room.id === roomId ? change(room) : room)));
}

/** 기다리는 시간이 끝난 것으로 만든다. */
const expire = (roomId: string) => {
  update(roomId, room => ({...room, returnDeadline: new Date(Date.now() - 1).toISOString()}));
  return act(() => sweepRooms());
};

async function open(button: string) {
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  if (button === '만들기') await user.click(await screen.findByRole('button', {name: '시청룸 만들기'}));
  const target = await screen.findByRole('button', {name: button});
  await waitFor(() => expect(target).toBeEnabled());
  await user.click(target);
  await screen.findByRole('log');
  return user;
}

test('참여자끼리 채팅하고, 들어오고 나간 것을 알린다', async () => {
  const roomId = createMinjiRoom();
  const user = await open('민지 방 입장');
  await waitFor(() => expect(isSubscribed(findUser('지수').id, `/sub/rooms/${roomId}/chat`)).toBe(true));
  expect(lines()).toEqual(['지수님이 입장했습니다.']);

  const input = screen.getByLabelText('채팅을 입력해주세요');
  await user.type(input, '   ');
  expect(screen.getByRole('button', {name: '전송'})).toBeDisabled();
  await user.type(input, '안녕하세요{Enter}');
  expect(await chat().findByText('안녕하세요')).toBeInTheDocument();
  expect(input).toHaveValue('');

  act(() =>
    broadcast({destination: `/sub/rooms/${roomId}/chat`, body: toChatMessage(findUser('민지'), '어서 오세요')}),
  );
  act(() => void addMember(roomId, createMember(findUser('하린'), 'VIEWER', 'harin')));
  expect(await chat().findByText('하린님이 입장했습니다.')).toBeInTheDocument();
  act(() => handleDisconnect('harin'));
  expect(await chat().findByText('하린님이 나갔습니다.')).toBeInTheDocument();
  expect(lines()).toEqual([
    '지수님이 입장했습니다.',
    '지수안녕하세요',
    '민지어서 오세요',
    '하린님이 입장했습니다.',
    '하린님이 나갔습니다.',
  ]);
  expect(input).toHaveAttribute('maxLength', '500');
});

test('방장이 끊기면 남은 시간을 보여주며 기다리고, 돌아오면 이어서 본다', async () => {
  const roomId = createMinjiRoom();
  await open('민지 방 입장');
  await screen.findByText('참여자 2명');
  act(() => handleDisconnect('minji'));
  expect(await screen.findByText(/방장의 연결이 끊겨/)).toHaveTextContent(/(30|29)초 안에/);
  expect(screen.getByText('방장 · 재접속 대기')).toBeInTheDocument();
  expect(screen.getByText('참여자 2명')).toBeInTheDocument();
  const {playback} = findWatching(findUser('민지').id)!.room;
  expect(playback.state).toBe('WAITING');

  act(() => void returnHost(roomId, 'minji-2'));
  await waitFor(() => expect(screen.queryByText(/방장의 연결이 끊겨/)).not.toBeInTheDocument());
  expect(screen.getByText('방장')).toBeInTheDocument();
  expect(findWatching(findUser('민지').id)!.room.playback).toMatchObject({
    state: 'PLAYING',
    positionMs: playback.positionMs,
  });
});

test('방장이 30초 안에 돌아오지 않으면 종료를 알리고 내보낸다', async () => {
  const roomId = createMinjiRoom();
  await open('민지 방 입장');
  act(() => handleDisconnect('minji'));
  await screen.findByText(/방장의 연결이 끊겨/);
  await expire(roomId);
  expect(await screen.findByText('방장이 돌아오지 않아 시청룸이 종료됐습니다.')).toBeInTheDocument();
  expect(await screen.findByLabelText('검색어를 입력하세요')).toBeInTheDocument();
});

test('방장은 다시 연결되면 자동으로 돌아가고, 멈춰 있던 영상은 멈춘 채로 둔다', async () => {
  await open('만들기');
  const jisu = findUser('지수').id;
  const {id} = findWatching(jisu)!.room.room;
  act(() => void changeQueue(id, () => [toQueueItem(db.playlists[0]!.items[0]!.video)]));
  await screen.findByRole('button', {name: '재생'});

  act(() => dropConnections());
  expect(await screen.findByRole('heading', {name: '시청룸으로 돌아가는 중입니다'})).toBeInTheDocument();
  expect(findWatching(jisu)!.member.state).toBe('WAITING');

  expect(await screen.findByText(/다시 연결됐습니다/, undefined, RECONNECT)).toBeInTheDocument();
  expect(await screen.findByRole('button', {name: '재생'})).toBeInTheDocument();
  expect(findWatching(jisu)!.room).toMatchObject({returnDeadline: null, playback: {state: 'PAUSED'}});
});

test('방장이 30초가 지나 돌아오면 종료된 방이라고 알린다', async () => {
  await open('만들기');
  const {id} = findWatching(findUser('지수').id)!.room.room;
  act(() => dropConnections());
  await screen.findByRole('heading', {name: '시청룸으로 돌아가는 중입니다'});
  await expire(id);
  expect(await screen.findByRole('dialog', {name: '종료된 시청룸입니다'}, RECONNECT)).toBeInTheDocument();
  expect(findOpenRooms().some(({room}) => room.id === id)).toBe(false);
});
