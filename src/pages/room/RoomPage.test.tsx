import {act, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {toast} from 'sonner';
import {afterEach, beforeEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {dropConnections, isSubscribed} from '@/mocks/realtime/stompServer';
import {addMember, changeRoom, closeRoom, removeMember} from '@/mocks/roomActions';
import {createMember, findOpenRooms, findWatching, loadRooms, saveRooms} from '@/mocks/rooms';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {useRoomStore} from '@/stores/roomStore';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

const findUser = (name: string) => db.users.find(user => user.name === name)!;
const findRoom = (title: string | null) => findOpenRooms().find(({room}) => room.title === title)!;
const QUIET_ROOM = '조용히 보는 방';
const contentPath = () => `/contents/${db.contents[0]!.id}`;
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const members = () => within(screen.getByRole('region', {name: '참여자'}));

beforeEach(() => signInAs('jisu@example.com'));
afterEach(() => void toast.dismiss()); // 안내는 화면 밖에 저장돼 다음 테스트에도 보인다

async function clickWhenEnabled(user: ReturnType<typeof renderApp>, name: string | RegExp) {
  const button = await screen.findByRole('button', {name});
  await waitFor(() => expect(button).toBeEnabled()); // 연결 ID를 받아야 누를 수 있다
  await user.click(button);
}

async function createRoomAsHost() {
  const user = renderApp(contentPath());
  await user.click(await screen.findByRole('button', {name: '시청룸 만들기'}));
  await clickWhenEnabled(user, '만들기');
  await screen.findByRole('heading', {name: '밤의 등대 같이 보기', level: 1});
  return user;
}

async function enterQuietRoom() {
  const user = renderApp(contentPath());
  await clickWhenEnabled(user, `${QUIET_ROOM} 입장`);
  await screen.findByRole('heading', {name: QUIET_ROOM, level: 1});
  return user;
}

test('제목을 비우고 만들면 작품명으로 방이 열리고, 참여자가 들어오고 나가면 바로 바뀐다', async () => {
  await createRoomAsHost();
  expect(
    members()
      .getAllByRole('listitem')
      .map(item => item.textContent),
  ).toEqual(['지수(나)방장']);

  const {room} = findWatching(findUser('지수').id)!;
  const minji = createMember(findUser('민지'), 'VIEWER', null);
  // 구독을 마치기 전에 들어와도 구독한 뒤 다시 조회해 맞춘다.
  act(() => void addMember(room.room.id, minji));
  expect(await members().findByText('참여자 2명')).toBeInTheDocument();
  expect(members().getByRole('button', {name: '민지 프로필'})).toBeInTheDocument();

  act(() => void removeMember(room.room.id, minji, ''));
  expect(await members().findByText('참여자 1명')).toBeInTheDocument();
});

test('방장이 다른 화면으로 가려면 방 종료를 확인해야 한다', async () => {
  const user = await createRoomAsHost();
  await user.click(screen.getByRole('link', {name: '플레이리스트'}));
  const dialog = await screen.findByRole('dialog', {name: '시청룸을 종료할까요?'});
  await user.click(within(dialog).getByRole('button', {name: '취소'}));
  expect(screen.getByRole('heading', {name: '밤의 등대 같이 보기'})).toBeInTheDocument();
  expect(findWatching(findUser('지수').id)).toBeDefined();

  await user.click(screen.getByRole('link', {name: '플레이리스트'}));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', {name: '방 종료'}));
  expect(await screen.findByText('시청룸을 종료했습니다.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('region', {name: '참여자'})).not.toBeInTheDocument());
  expect(screen.queryByText('시청룸에 들어가 있지 않습니다')).not.toBeInTheDocument();
  expect(findOpenRooms().some(({room}) => room.host.name === '지수')).toBe(false);
});

test('프로필 팝업에서 프로필을 보려면 방에서 나가야 한다', async () => {
  const user = await enterQuietRoom();
  await user.click(members().getByRole('button', {name: '서연 프로필'}));
  await user.click(await screen.findByRole('button', {name: '프로필 보기'}));
  const dialog = await screen.findByRole('dialog', {name: '시청룸에서 나갈까요?'});
  await user.click(within(dialog).getByRole('button', {name: '나가기'}));

  expect(await screen.findByRole('heading', {name: '서연', level: 1})).toBeInTheDocument();
  expect(findRoom(QUIET_ROOM).members).toHaveLength(2);
});

test('방장이 방을 끝내면 안내하고 작품 목록으로 보낸다', async () => {
  await enterQuietRoom();
  act(() => void closeRoom(findRoom(QUIET_ROOM).room.id, 'HOST_CLOSED'));
  expect(await screen.findByText('시청룸이 종료됐습니다.')).toBeInTheDocument();
  expect(await screen.findByLabelText('검색어를 입력하세요')).toBeInTheDocument();
});

test('끝난 방에 들어가면 안내하고 목록을 다시 불러온다', async () => {
  const user = renderApp(contentPath());
  await screen.findByRole('button', {name: `${QUIET_ROOM} 입장`});
  closeRoom(findRoom(QUIET_ROOM).room.id, 'HOST_CLOSED');
  await clickWhenEnabled(user, `${QUIET_ROOM} 입장`);
  expect(await screen.findByRole('dialog', {name: '종료된 시청룸입니다'})).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '닫기'}));
  expect(await screen.findByText(/열려 있는 시청룸이 없습니다/)).toBeInTheDocument();
});

test('끝난 방의 주소에서 입장하면 끝난 방이라고 알리고 입장 버튼을 없앤다', async () => {
  const {id} = findRoom(QUIET_ROOM).room;
  closeRoom(id, 'HOST_CLOSED');
  const user = renderApp(`/rooms/${id}`);
  await clickWhenEnabled(user, '입장');
  await user.click(await screen.findByRole('button', {name: '닫기'}));

  expect(screen.getByRole('heading', {name: '종료된 시청룸입니다', level: 1})).toBeInTheDocument();
  expect(screen.queryByRole('button', {name: '입장'})).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '작품 목록으로'}));
  expect(await screen.findByLabelText('검색어를 입력하세요')).toBeInTheDocument();
});

test('다른 창에서 참여 중이면 입장과 만들기를 거절한 이유를 보여준다', async () => {
  addMember(findRoom(null).room.id, createMember(findUser('지수'), 'VIEWER', null));
  const user = renderApp(contentPath());
  await clickWhenEnabled(user, `${QUIET_ROOM} 입장`);
  expect(await screen.findByRole('dialog', {name: '이미 시청룸에 참여 중입니다'})).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '닫기'}));

  await user.click(screen.getByRole('button', {name: '시청룸 만들기'}));
  await clickWhenEnabled(user, '만들기');
  expect(await screen.findByRole('dialog', {name: '이미 시청룸에 참여 중입니다'})).toBeInTheDocument();
});

test('참여자는 연결이 끊기면 퇴장되고 직접 다시 입장한다', async () => {
  const user = await enterQuietRoom();
  act(() => dropConnections());
  expect(await screen.findByRole('heading', {name: '시청룸에 들어가 있지 않습니다'})).toBeInTheDocument();
  expect(findRoom(QUIET_ROOM).members).toHaveLength(2);

  const button = screen.getByRole('button', {name: '입장'});
  await waitFor(() => expect(button).toBeEnabled(), {timeout: 4000});
  await user.click(button);
  expect(await screen.findByRole('heading', {name: QUIET_ROOM, level: 1})).toBeInTheDocument();
  expect(members().getByText('참여자 3명')).toBeInTheDocument();
});

test('방에서 로그아웃하면 묻지 않고 방에서 나간다', async () => {
  const user = await enterQuietRoom();
  await user.click(screen.getByText('로그아웃'));
  expect(await screen.findByRole('button', {name: '로그인'})).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(findRoom(QUIET_ROOM).members).toHaveLength(2);
});

test('나가기가 403으로 거절되면 방에 남아 이유를 알리고, 다시 나갈 수 있다', async () => {
  const user = await enterQuietRoom();
  const reject = () => HttpResponse.json({message: '요청을 확인하지 못했습니다.'}, {status: 403});
  server.use(http.delete('/api/rooms/:roomId/members/me', reject, {once: true}));
  await user.click(screen.getByRole('button', {name: '나가기'}));
  expect(await screen.findByText('요청을 확인하지 못했습니다.')).toBeInTheDocument();
  expect(screen.getByRole('heading', {name: QUIET_ROOM, level: 1})).toBeInTheDocument();
  expect(findWatching(findUser('지수').id)).toBeDefined();

  await user.click(screen.getByRole('button', {name: '나가기'}));
  expect(await screen.findByLabelText('검색어를 입력하세요')).toBeInTheDocument();
  expect(findWatching(findUser('지수').id)).toBeUndefined();
});

test('방 종료가 403으로 거절되면 종료했다고 알리지 않는다', async () => {
  const user = await createRoomAsHost();
  const reject = () => HttpResponse.json({message: '요청을 확인하지 못했습니다.'}, {status: 403});
  server.use(http.post('/api/rooms/:roomId/close', reject));
  await user.click(screen.getByRole('button', {name: '방 종료'}));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', {name: '방 종료'}));
  expect(await screen.findByText('요청을 확인하지 못했습니다.')).toBeInTheDocument();
  expect(screen.queryByText('시청룸을 종료했습니다.')).not.toBeInTheDocument();
  expect(useRoomStore.getState().membership).not.toBeNull();
});

test.each([404, 409, 410])('이미 끝났거나 해제된 참여(%i)는 나간 것으로 본다', async status => {
  const user = await enterQuietRoom();
  server.use(http.delete('/api/rooms/:roomId/members/me', () => new HttpResponse(null, {status})));
  await user.click(screen.getByRole('button', {name: '나가기'}));
  expect(await screen.findByLabelText('검색어를 입력하세요')).toBeInTheDocument();
});

test('나가는 중에 방이 끝나고 나가기 요청이 실패하면 종료를 한 번만 알리고 내보낸다', async () => {
  const user = await enterQuietRoom();
  const {id} = findRoom(QUIET_ROOM).room;
  await waitFor(() => expect(isSubscribed(findUser('지수').id, `/sub/rooms/${id}/events`)).toBe(true));
  server.use(
    http.delete('/api/rooms/:roomId/members/me', async () => {
      await wait(50); // 화면이 나가는 중으로 바뀐 뒤에
      act(() => void closeRoom(id, 'HOST_CLOSED'));
      await wait(50); // 종료 이벤트가 응답보다 먼저 도착한다
      return HttpResponse.json({message: '나가지 못했습니다.'}, {status: 500});
    }),
  );
  await user.click(screen.getByRole('button', {name: '나가기'}));
  expect(await screen.findByLabelText('검색어를 입력하세요')).toBeInTheDocument();
  expect(screen.getAllByText('시청룸이 종료됐습니다.')).toHaveLength(1);
  expect(screen.queryByText('나가지 못했습니다.')).not.toBeInTheDocument();
});

test('놓친 이벤트를 다시 조회하지 못하면 화면을 둔 채 알리고 다시 시도할 수 있다', async () => {
  const user = await enterQuietRoom();
  const {id} = findRoom(QUIET_ROOM).room;
  await waitFor(() => expect(isSubscribed(findUser('지수').id, `/sub/rooms/${id}/events`)).toBe(true));
  await act(() => wait(100)); // 구독 직후의 조회를 마친다
  server.use(http.get('/api/rooms/:roomId', () => new HttpResponse(null, {status: 400})));

  // 이벤트를 보내지 않고 버전만 올려 하나를 놓친 상황을 만든다.
  saveRooms(loadRooms().map(room => (room.room.id === id ? {...room, version: room.version + 1} : room)));
  act(() => void addMember(id, createMember(findUser('하린'), 'VIEWER', null)));
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('방의 최신 상태를 불러오지 못했습니다.');
  expect(members().getByText('참여자 3명')).toBeInTheDocument();

  // 이미 반영한 버전의 이벤트가 다시 와도 안내를 지우지 않는다.
  saveRooms(loadRooms().map(room => (room.room.id === id ? {...room, version: 0} : room)));
  act(() => void changeRoom(id, 'MEMBERS', room => room.members));
  expect(screen.getByRole('alert')).toBeInTheDocument();
  saveRooms(loadRooms().map(room => (room.room.id === id ? {...room, version: 40} : room)));

  server.resetHandlers();
  await user.click(within(alert).getByRole('button', {name: '다시 시도'}));
  expect(await members().findByText('참여자 4명')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

/** 입장 요청의 응답을 붙잡아 둔다. 돌려준 함수를 부르면 응답이 도착한다. */
function holdAdmission() {
  let release = () => {};
  const held = new Promise<void>(resolve => (release = resolve));
  let isRequested = false;
  let isAnswered = false;
  server.use(
    http.post(
      '/api/rooms/:roomId/members',
      async () => {
        const {room, members: roomMembers, ...rest} = findRoom(QUIET_ROOM);
        isRequested = true;
        await held;
        isAnswered = true;
        const snapshot = {
          ...rest,
          room: {...room, displayTitle: QUIET_ROOM, participantCount: 2, hostWaiting: false},
          members: roomMembers,
        };
        return HttpResponse.json({membershipId: 'late', resumed: false, snapshot});
      },
      {once: true},
    ),
  );
  return {
    waitForRequest: () => waitFor(() => expect(isRequested).toBe(true)),
    release: async () => {
      release();
      await waitFor(() => expect(isAnswered).toBe(true));
      await act(() => wait(50));
    },
  };
}

test('다시 연결된 뒤 늦게 온 이전 연결의 입장 응답은 버린다', async () => {
  const user = renderApp(contentPath());
  const admission = holdAdmission();
  await clickWhenEnabled(user, `${QUIET_ROOM} 입장`);
  await admission.waitForRequest();
  const {connectionId} = useRealtimeStore.getState();
  act(() => dropConnections());
  await waitFor(() => expect(useRealtimeStore.getState().connectionId).toBeTruthy(), {timeout: 4000});
  expect(useRealtimeStore.getState().connectionId).not.toBe(connectionId);

  await admission.release();
  expect(useRoomStore.getState().membership).toBeNull();
  expect(screen.getByRole('button', {name: `${QUIET_ROOM} 입장`})).toBeInTheDocument();
});

test('로그아웃한 뒤 늦게 온 입장 응답은 버린다', async () => {
  const user = renderApp(contentPath());
  const admission = holdAdmission();
  await clickWhenEnabled(user, `${QUIET_ROOM} 입장`);
  await admission.waitForRequest();
  await user.click(screen.getByText('로그아웃'));
  await screen.findByRole('button', {name: '로그인'});
  await admission.release();
  expect(useRoomStore.getState().membership).toBeNull();
});

type AppUser = ReturnType<typeof renderApp>;
const clickInPopup = (name: string) => async (user: AppUser) => {
  await user.click(members().getByRole('button', {name: '서연 프로필'}));
  await user.click(await screen.findByRole('button', {name}));
};

test.each<[string, (user: AppUser) => Promise<void>, string]>([
  ['로고', user => user.click(screen.getByRole('link', {name: '홈'})), '/contents'],
  ['내 메뉴의 프로필', user => user.click(screen.getByRole('button', {name: '프로필', hidden: true})), '/profiles/'],
  ['팝업의 프로필 보기', clickInPopup('프로필 보기'), '/profiles/'],
  ['팝업의 메시지', clickInPopup('메시지'), '/conversations'],
  ['뒤로 가기', user => act(() => user.router.navigate(-1)), '/contents/'],
])('방 안에서 %s(으)로 나가려 하면 확인하고, 나가면 그 화면으로 간다', async (_name, move, path) => {
  const user = await enterQuietRoom();
  await act(async () => {}); // 방을 그린 뒤의 effect에서 이동을 막기 시작한다
  const {pathname} = user.router.state.location;
  await move(user);
  const dialog = within(await screen.findByRole('dialog', {name: '시청룸에서 나갈까요?'}));
  expect(user.router.state.location.pathname).toBe(pathname);
  expect(findWatching(findUser('지수').id)).toBeDefined();

  await user.click(dialog.getByRole('button', {name: '나가기'}));
  await waitFor(() => expect(user.router.state.location.pathname).toContain(path));
  expect(findWatching(findUser('지수').id)).toBeUndefined();
});

test('방을 만들면 팔로워에게 알림이 간다', async () => {
  await createRoomAsHost();
  const received = db.notifications.filter(({content}) => content === '지수님이 "밤의 등대 같이 보기"를 열었습니다.');
  expect(received.map(({receiverId}) => receiverId)).toEqual([findUser('민지').id, findUser('서연').id]);
});
