import {act, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {dropConnections} from '@/mocks/realtime/stompServer';
import {addMember, closeRoom, removeMember} from '@/mocks/roomActions';
import {createMember, findOpenRooms, findWatching} from '@/mocks/rooms';
import {renderApp, signInAs} from '@/test/renderApp';

const findUser = (name: string) => db.users.find(user => user.name === name)!;
const findRoom = (title: string | null) => findOpenRooms().find(({room}) => room.title === title)!;
const QUIET_ROOM = '조용히 보는 방';
const contentPath = () => `/contents/${db.contents[0]!.id}`;
const members = () => within(screen.getByRole('region', {name: '참여자'}));

beforeEach(() => signInAs('jisu@example.com'));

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
