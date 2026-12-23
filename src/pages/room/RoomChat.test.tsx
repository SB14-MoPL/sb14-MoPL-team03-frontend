import {act, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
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
  toRoomState,
} from '@/mocks/rooms';
import {useRoomStore} from '@/stores/roomStore';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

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
  const user = await open('만들기');
  const {id} = findWatching(findUser('지수').id)!.room.room;
  act(() => dropConnections());
  await screen.findByRole('heading', {name: '시청룸으로 돌아가는 중입니다'});
  await expire(id);
  expect(await screen.findByRole('dialog', {name: '종료된 시청룸입니다'}, RECONNECT)).toBeInTheDocument();
  expect(findOpenRooms().some(({room}) => room.id === id)).toBe(false);
  expect(screen.queryByText('시청룸으로 돌아가는 중입니다')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '닫기'}));
  expect(screen.getByRole('heading', {name: '종료된 시청룸입니다'})).toBeInTheDocument();
  expect(screen.queryByRole('button', {name: '입장'})).not.toBeInTheDocument();
});

test('방장이 방을 끝낸 뒤 뒤로 가도 자동으로 입장하지 않는다', async () => {
  const user = await open('만들기');
  await user.click(screen.getByRole('button', {name: '방 종료'}));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', {name: '방 종료'}));
  await screen.findByLabelText('검색어를 입력하세요');
  let enterCount = 0;
  server.use(http.post('/api/rooms/:roomId/members', () => void (enterCount += 1)));

  await act(() => user.router.navigate(-1));
  expect(await screen.findByRole('heading', {name: '시청룸에 들어가 있지 않습니다'})).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', {name: '입장'})).toBeEnabled());
  await act(() => new Promise(resolve => setTimeout(resolve, 100)));
  expect(enterCount).toBe(0);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('자동으로 돌아간 뒤 도착한 이전 연결의 입장 응답은 새 참여를 덮지 않고, 방문 기록도 늘지 않는다', async () => {
  const user = await open('만들기');
  const {id} = findWatching(findUser('지수').id)!.room.room;
  let releaseA = () => {};
  const heldA = new Promise<void>(resolve => (releaseA = resolve));
  let enterCount = 0;
  let isAnsweredA = false;
  server.use(
    // 첫 복귀 A는 서버에서 성공했지만 응답만 늦는다. 두 번째 복귀 B는 바로 응답한다.
    http.post('/api/rooms/:roomId/members', async ({request}) => {
      enterCount += 1;
      const {connectionId} = (await request.json()) as {connectionId: string};
      const isA = enterCount === 1;
      const {room, host} = returnHost(id, connectionId);
      const body = {membershipId: host.membershipId, resumed: true, snapshot: toRoomState(room)};
      if (isA) {
        await heldA;
        isAnsweredA = true;
      }
      return HttpResponse.json(body);
    }),
  );
  act(() => dropConnections());
  await waitFor(() => expect(enterCount).toBe(1), RECONNECT);
  act(() => dropConnections());
  await waitFor(() => expect(enterCount).toBe(2), RECONNECT);
  await screen.findByRole('log', {name: '채팅 내용'});
  const {membership} = useRoomStore.getState();

  releaseA();
  await waitFor(() => expect(isAnsweredA).toBe(true));
  await act(() => new Promise(resolve => setTimeout(resolve, 100)));
  expect(useRoomStore.getState().membership).toBe(membership);
  expect(screen.getByRole('log', {name: '채팅 내용'})).toBeInTheDocument();
  expect(enterCount).toBe(2);

  // 방에 들어온 기록이 하나뿐이면 뒤로 갈 때 방을 나갈지 묻는다.
  await act(() => user.router.navigate(-1));
  expect(await screen.findByRole('dialog', {name: '시청룸을 종료할까요?'})).toBeInTheDocument();
}, 15_000);

test('복귀 요청이 실패하면 돌아가는 중이라고 하지 않고, 직접 다시 입장할 수 있다', async () => {
  const user = await open('만들기');
  server.use(http.post('/api/rooms/:roomId/members', () => new HttpResponse(null, {status: 500}), {once: true}));
  act(() => dropConnections());
  await user.click(await screen.findByRole('button', {name: '닫기'}, RECONNECT));
  expect(screen.getByRole('heading', {name: '시청룸에 들어가 있지 않습니다'})).toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '입장'}));
  expect(await screen.findByRole('log', {name: '채팅 내용'})).toBeInTheDocument();
});
