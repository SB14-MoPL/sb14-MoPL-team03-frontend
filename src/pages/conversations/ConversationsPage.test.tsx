import {screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {sendDirectMessage} from '@/mocks/directMessages';
import {onPublish} from '@/mocks/realtime/channel';
import {channels} from '@/mocks/realtime/channels';
import {dropConnections, isSubscribed} from '@/mocks/realtime/stompServer';
import {renderApp, signInAs} from '@/test/renderApp';
import {holdNextList, settle, waitForConnection, waitForStream} from '@/test/realtime';
import {scrollToEnd, server} from '@/test/setup';

const JISU = 'jisu@example.com';
const [minjiChat, seoyeonChat] = db.conversations as [(typeof db.conversations)[0], (typeof db.conversations)[0]];
const [jisu, minji, seoyeon, hyunwoo] = db.users.map(({id}) => id) as [string, string, string, string];
const find = (id: string) => db.conversations.find(conversation => conversation.id === id)!;
const input = () => screen.findByLabelText('메시지 입력');
const messageList = () => screen.findByRole('list', {name: '대화 내용'});
const waitForSubscription = (id: string) =>
  waitFor(() => expect(isSubscribed(jisu, `/sub/conversations/${id}/direct-messages`)).toBe(true));

test('대화를 열면 안 읽음 표시가 사라지고 마지막 받은 메시지까지 읽는다', async () => {
  signInAs(JISU);
  const user = renderApp('/conversations');
  expect(await screen.findByText('메시지를 볼 대화를 골라 주세요.')).toBeInTheDocument();
  const item = await screen.findByRole('link', {name: /서연/});
  expect(within(item).getByRole('img', {name: '안 읽음'})).toBeInTheDocument();

  await user.click(item);
  expect(await within(await messageList()).findByText('네, 이번 주말에 같이 봐요.')).toBeInTheDocument();
  await waitFor(() => expect(find(seoyeonChat.id).lastReadMessageIds[jisu]).toBe(db.messages.at(-1)!.id));

  await user.click(screen.getByRole('link', {name: /민지/}));
  await waitFor(() => expect(screen.queryByRole('img', {name: '안 읽음'})).not.toBeInTheDocument());
});

test('열린 대화에서 메시지를 주고받는다', async () => {
  signInAs(JISU);
  const user = renderApp(`/conversations/${minjiChat.id}`);
  const box = await input();
  const button = screen.getByRole('button', {name: '전송'});
  await waitForSubscription(minjiChat.id);

  await user.type(box, '   ');
  expect(button).toBeDisabled();
  await user.type(box, '여덟 시에 만나요.{Enter}');
  expect(await within(await messageList()).findByText('여덟 시에 만나요.')).toBeInTheDocument();
  expect(box).toHaveValue('');

  sendDirectMessage(find(minjiChat.id), minji, '네, 기다릴게요.');
  expect(await within(await messageList()).findByText('네, 기다릴게요.')).toBeInTheDocument();
  await waitFor(() => expect(find(minjiChat.id).lastReadMessageIds[jisu]).toBe(db.messages.at(-1)!.id));
  // 열린 대화의 메시지는 알림으로 오지 않는다
  expect(db.notifications.some(({kind, receiverId}) => kind === 'DM' && receiverId === jisu)).toBe(false);
});

test('닫힌 대화에 온 메시지는 목록과 알림에 나타난다', async () => {
  signInAs(JISU);
  renderApp(`/conversations/${seoyeonChat.id}`);
  await waitForSubscription(seoyeonChat.id);
  await screen.findByRole('link', {name: /민지/});

  sendDirectMessage(find(minjiChat.id), minji, '방 열었어요?');

  const item = await screen.findByRole('link', {name: /방 열었어요/});
  expect(within(item).getByRole('img', {name: '안 읽음'})).toBeInTheDocument();
  expect(screen.getAllByRole('link', {name: /민지|서연/})[0]).toBe(item);
  expect(await screen.findByRole('button', {name: '알림, 안 읽음 4개'})).toBeInTheDocument();
});

test('위로 올리면 이전 메시지를 불러온다', async () => {
  signInAs(JISU);
  renderApp(`/conversations/${minjiChat.id}`);
  const list = await messageList();
  expect(within(list).getAllByRole('listitem')).toHaveLength(20);

  await waitFor(() => {
    scrollToEnd();
    expect(within(list).getAllByRole('listitem')).toHaveLength(28);
  });
  expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('안녕하세요. 플레이리스트 잘 봤어요.');
});

test('상대 이름으로 대화를 검색한다', async () => {
  signInAs(JISU);
  const user = renderApp('/conversations');
  await screen.findByRole('link', {name: /민지/});

  await user.type(screen.getByLabelText('이름으로 검색하세요'), '서연');
  await waitFor(() => expect(screen.queryByRole('link', {name: /민지/})).not.toBeInTheDocument());
  expect(await screen.findByRole('link', {name: /서연/})).toBeInTheDocument();

  await user.type(screen.getByLabelText('이름으로 검색하세요'), '없는 이름');
  expect(await screen.findByText('검색 결과가 없습니다.')).toBeInTheDocument();
});

test('대화가 없는 회원에게 첫 메시지를 보내면 그때 대화가 생긴다', async () => {
  signInAs(JISU);
  const user = renderApp(`/conversations?userId=${hyunwoo}`);
  expect(await screen.findByText('새로운 대화를 시작합니다.')).toBeInTheDocument();
  expect(screen.getByRole('heading', {name: '현우'})).toBeInTheDocument();

  // 쓰다가 나가면 아무것도 남지 않는다
  await user.type(await input(), '쓰다 만 글');
  await user.click(await screen.findByRole('link', {name: /민지/}));
  await messageList();
  expect(db.conversations).toHaveLength(2);
});

test('첫 메시지를 보내면 새 대화가 열리고 목록에 나타난다', async () => {
  signInAs(JISU);
  const user = renderApp(`/conversations?userId=${hyunwoo}`);
  await user.type(await input(), '안녕하세요, 현우님.');
  await user.click(screen.getByRole('button', {name: '전송'}));

  expect(await within(await messageList()).findByText('안녕하세요, 현우님.')).toBeInTheDocument();
  expect(await screen.findByRole('link', {name: /현우.*안녕하세요/})).toBeInTheDocument();
  expect(db.conversations).toHaveLength(3);
});

test('이미 대화한 회원이면 기존 대화를 연다', async () => {
  signInAs(JISU);
  renderApp(`/conversations?userId=${seoyeon}`);
  expect(await within(await messageList()).findByText('새벽 주방 보셨어요?')).toBeInTheDocument();
  expect(db.conversations).toHaveLength(2);
});

test('끊긴 동안에는 보낼 수 없고, 다시 연결되면 그사이 온 메시지를 불러온다', async () => {
  signInAs(JISU);
  const user = renderApp(`/conversations/${minjiChat.id}`);
  await user.type(await input(), '보낼 글');
  await waitForSubscription(minjiChat.id);

  dropConnections();
  expect(await screen.findByText(/연결하는 중입니다/)).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '전송'})).toBeDisabled();
  expect(await input()).toHaveValue('보낼 글');
  db.messages.push({...db.messages[0]!, id: 'missed', content: '끊긴 사이', createdAt: new Date().toISOString()});

  const list = await messageList();
  expect(await within(list).findByText('끊긴 사이', undefined, {timeout: 4000})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '전송'})).toBeEnabled();
});

test('보낸 메시지가 돌아오지 않으면 오류를 알리고 글을 남긴다', async () => {
  channels.unshift(onPublish('/pub/conversations/:conversationId/direct-messages', () => undefined));
  signInAs(JISU);
  const user = renderApp(`/conversations/${minjiChat.id}`);
  await user.type(await input(), '사라진 글');
  await waitForSubscription(minjiChat.id);
  await user.type(await input(), '{Enter}');

  expect(await screen.findByText(/메시지를 보내지 못했습니다/, undefined, {timeout: 6000})).toBeInTheDocument();
  expect(await input()).toHaveValue('사라진 글');
  channels.shift();
}, 10_000);

test('대화가 없으면 없다고 알린다', async () => {
  signInAs('admin@example.com');
  renderApp('/conversations');
  expect(await screen.findByText('대화 목록이 없습니다.')).toBeInTheDocument();
});

test('대화 목록을 불러오지 못하면 오류를 보여준다', async () => {
  server.use(http.get('/api/conversations', () => HttpResponse.json({message: '점검 중입니다.'}, {status: 400})));
  signInAs(JISU);
  renderApp('/conversations');
  expect(await screen.findByRole('alert')).toHaveTextContent('점검 중입니다.');
});

test('당사자가 아닌 대화를 열면 오류를 보여준다', async () => {
  signInAs('hyunwoo@example.com');
  renderApp(`/conversations/${minjiChat.id}`);
  expect(await screen.findByRole('alert')).toHaveTextContent('접근 권한이 없습니다.');
});

test('첫 조회가 끝나기 전에 온 메시지도 보여준다', async () => {
  signInAs(JISU);
  const held = await holdNextList(`/api/conversations/${minjiChat.id}/direct-messages`);
  renderApp(`/conversations/${minjiChat.id}`);
  await held.arrived;
  await waitForSubscription(minjiChat.id);

  sendDirectMessage(find(minjiChat.id), minji, '조회 중에 보냄');
  await settle();
  held.release();

  expect(await within(await messageList()).findAllByText('조회 중에 보냄')).toHaveLength(1);
});

test('첫 메시지를 쓰는 중에 상대가 먼저 보내면 쓴 글을 유지한 채 대화를 연다', async () => {
  signInAs(JISU);
  const streamOpened = waitForStream();
  const user = renderApp(`/conversations?userId=${hyunwoo}`);
  await user.type(await input(), '먼저 쓰던 글');
  await streamOpened;
  await settle();

  sendDirectMessage({id: 'new-chat', userIds: [hyunwoo, jisu], lastReadMessageIds: {}}, hyunwoo, '먼저 보냅니다.');

  expect(await within(await messageList()).findByText('먼저 보냅니다.')).toBeInTheDocument();
  expect(await input()).toHaveValue('먼저 쓰던 글');

  // 다른 대화로 옮기면 남지 않는다
  await user.click(screen.getByRole('link', {name: /민지/}));
  await within(await messageList()).findByText('좋아요. 방 열게요.');
  expect(await input()).toHaveValue('');
});

test('첫 메시지를 보내는 중에 상대가 먼저 보내도 보낸 글이 입력칸에 남지 않는다', async () => {
  let release!: () => void;
  const released = new Promise<void>(resolve => (release = resolve));
  server.use(
    http.post('/api/conversations', async () => {
      await released;
    }),
  );
  signInAs(JISU);
  const streamOpened = waitForStream();
  const user = renderApp(`/conversations?userId=${hyunwoo}`);
  await user.type(await input(), '동시에 보낸 글{Enter}');
  await streamOpened;
  sendDirectMessage({id: 'new-chat', userIds: [hyunwoo, jisu], lastReadMessageIds: {}}, hyunwoo, '먼저 보냅니다.');
  await settle();
  release();

  expect(await within(await messageList()).findByText('동시에 보낸 글')).toBeInTheDocument();
  expect(await input()).toHaveValue('');
});

test('앞 메시지가 늦게 돌아와도 지금 보내는 글을 성공으로 처리하지 않는다', async () => {
  channels.unshift(onPublish('/pub/conversations/:conversationId/direct-messages', () => undefined));
  signInAs(JISU);
  const user = renderApp(`/conversations/${minjiChat.id}`);
  const box = await input();
  await waitForSubscription(minjiChat.id);
  await user.type(box, '지금 보내는 글{Enter}');

  sendDirectMessage(find(minjiChat.id), jisu, '늦게 온 앞 메시지');
  expect(await within(await messageList()).findByText('늦게 온 앞 메시지')).toBeInTheDocument();
  expect(box).toHaveValue('지금 보내는 글');

  sendDirectMessage(find(minjiChat.id), jisu, '지금 보내는 글');
  await waitFor(() => expect(box).toHaveValue(''));
  channels.shift();
});

test('읽음 저장이 실패하면 다시 시도하고, 계속 실패하면 안 읽음 표시를 남긴다', async () => {
  let readCount = 0;
  server.use(
    http.post('/api/conversations/:conversationId/direct-messages/:messageId/read', () => {
      readCount += 1;
      return new HttpResponse(null, {status: 503});
    }),
  );
  signInAs(JISU);
  renderApp(`/conversations/${seoyeonChat.id}`);
  await messageList();

  expect(await screen.findByRole('img', {name: '안 읽음'}, {timeout: 6000})).toBeInTheDocument();
  expect(readCount).toBe(3);
}, 10_000);

test('닫힌 대화에 메시지가 와도 열린 대화의 이력은 다시 불러오지 않는다', async () => {
  signInAs(JISU);
  const streamOpened = waitForStream();
  renderApp(`/conversations/${seoyeonChat.id}`);
  await messageList();
  await Promise.all([streamOpened, waitForConnection()]);
  await waitFor(() => expect(find(seoyeonChat.id).lastReadMessageIds[jisu]).toBeTruthy());
  await settle();
  const paths: string[] = [];
  server.events.on('request:start', ({request}) => paths.push(new URL(request.url).pathname));

  sendDirectMessage(find(minjiChat.id), minji, '방 열었어요?');
  await screen.findByRole('link', {name: /방 열었어요/});
  await settle();

  expect(paths).toContain('/api/conversations');
  expect(paths.filter(path => path.startsWith(`/api/conversations/${seoyeonChat.id}`))).toEqual([]);
});
