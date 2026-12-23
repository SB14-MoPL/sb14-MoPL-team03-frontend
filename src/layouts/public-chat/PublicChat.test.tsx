import {act, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {beforeEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {addPublicChat} from '@/mocks/publicChats';
import {broadcast, isSubscribed} from '@/mocks/realtime/stompServer';
import {findWatching, toChatMessage} from '@/mocks/rooms';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

const findUser = (name: string) => db.users.find(user => user.name === name)!;
const chat = () => within(screen.getByRole('log', {name: '공개 채팅 내용'}));
const contents = () =>
  chat()
    .queryAllByRole('listitem')
    .map(item => item.querySelector('p:last-child')!.textContent);
const waitForSubscription = (type: string) =>
  waitFor(() => expect(isSubscribed(findUser('지수').id, `/sub/public-chats/${type}`)).toBe(true));

beforeEach(() => signInAs('jisu@example.com'));

async function openChat() {
  const user = renderApp('/contents');
  await user.click(await screen.findByRole('button', {name: '공개 채팅 열기'}));
  await screen.findByRole('dialog', {name: '공개 채팅'});
  return user;
}

const waitForButton = async (name: string) => {
  const button = await screen.findByRole('button', {name});
  await waitFor(() => expect(button).toBeEnabled());
  return button;
};

test('지난 대화를 보여주고, 유형을 바꾸면 그 유형의 대화와 방만 보인다', async () => {
  const user = await openChat();
  expect(await chat().findByText('밤의 등대 보신 분 있나요?')).toBeInTheDocument();
  expect(await screen.findByRole('button', {name: '조용히 보는 방 입장'})).toBeInTheDocument();
  await user.type(screen.getByLabelText('영화 채팅에 메시지를 보내보세요'), '쓰다 만 글');

  await user.click(screen.getByRole('button', {name: 'TV 시리즈'}));
  expect(await chat().findByText('골목 탐정단 2화 언제 나오나요?')).toBeInTheDocument();
  expect(contents()).toHaveLength(1);
  expect(screen.getByLabelText('TV 시리즈 채팅에 메시지를 보내보세요')).toHaveValue('');
  expect(await screen.findByRole('button', {name: '새벽 주방 같이 보기 입장'})).toBeInTheDocument();
  expect(screen.queryByRole('button', {name: '조용히 보는 방 입장'})).not.toBeInTheDocument();
  await waitForSubscription('tvSeries');
  act(() => addPublicChat({type: 'movie', message: toChatMessage(findUser('민지'), '영화 이야기')}));
  act(() => addPublicChat({type: 'tvSeries', message: toChatMessage(findUser('민지'), '다음 주요')}));
  expect(await chat().findByText('다음 주요')).toBeInTheDocument();
  expect(contents()).toHaveLength(2);

  await user.click(screen.getByRole('button', {name: '스포츠'}));
  expect(await chat().findByText(/아직 대화가 없습니다/)).toBeInTheDocument();
  expect(await screen.findByText('열린 방이 없습니다.')).toBeInTheDocument();
});

test('보낸 메시지가 바로 보이고, 이력과 겹치는 메시지는 한 번만 보인다', async () => {
  const user = await openChat();
  await chat().findByText('밤의 등대 보신 분 있나요?');
  await waitForSubscription('movie');
  await user.type(screen.getByLabelText('영화 채팅에 메시지를 보내보세요'), '저도 볼래요{Enter}');
  expect(await chat().findByText('저도 볼래요')).toBeInTheDocument();
  const before = contents();
  expect(before.at(-1)).toBe('저도 볼래요');

  act(() => broadcast({destination: '/sub/public-chats/movie', body: db.publicChats.movie[1]}));
  act(() => addPublicChat({type: 'movie', message: toChatMessage(findUser('민지'), '들어오세요')}));
  expect(await chat().findByText('들어오세요')).toBeInTheDocument();
  expect(contents()).toEqual([...before, '들어오세요']);

  // 닫았다 다시 열면 쓰다 만 글은 사라지고 대화는 이력으로 남는다.
  await user.type(screen.getByLabelText('영화 채팅에 메시지를 보내보세요'), '쓰다 만 글');
  await user.click(screen.getByRole('button', {name: '닫기'}));
  await user.click(screen.getByRole('button', {name: '공개 채팅 열기'}));
  expect(await chat().findByText('들어오세요')).toBeInTheDocument();
  expect(contents()).toEqual([...before, '들어오세요']);
  expect(screen.getByLabelText('영화 채팅에 메시지를 보내보세요')).toHaveValue('');
});

test('대화를 불러오지 못하면 다시 시도할 수 있다', async () => {
  server.use(http.get('/api/public-chats', () => new HttpResponse(null, {status: 500})));
  const user = await openChat();
  const retry = await chat().findByRole('button', {name: '다시 시도'}, {timeout: 4000});
  server.resetHandlers();
  await user.click(retry);
  expect(await chat().findByText('밤의 등대 보신 분 있나요?')).toBeInTheDocument();
});

test('작품을 골라 시청룸을 만들면 채팅이 닫히고 방으로 간다', async () => {
  const user = await openChat();
  await user.click(await screen.findByRole('button', {name: '시청룸 만들기'}));
  const dialog = within(await screen.findByRole('dialog', {name: '시청룸 만들기'}));
  await user.click(await waitForButton('만들기'));
  expect(dialog.getByRole('alert')).toHaveTextContent('작품을 골라 주세요.');

  expect(await dialog.findByRole('button', {name: /여름의 끝/})).toBeInTheDocument();
  expect(dialog.queryByRole('button', {name: /골목 탐정단/})).not.toBeInTheDocument();
  await user.type(dialog.getByLabelText('작품 검색'), '여름');
  await waitFor(() => expect(dialog.queryByRole('button', {name: /밤의 등대/})).not.toBeInTheDocument());
  await user.click(await dialog.findByRole('button', {name: /여름의 끝/}));
  await user.click(dialog.getByRole('button', {name: '만들기'}));

  expect(await screen.findByRole('heading', {name: '여름의 끝 같이 보기', level: 1})).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(findWatching(findUser('지수').id)!.member.role).toBe('HOST');
});

test('시청룸에서는 화면 옆에 열리고 활성 시청룸이 없다', async () => {
  const user = await openChat();
  await user.click(await waitForButton('조용히 보는 방 입장'));
  await screen.findByRole('heading', {name: '조용히 보는 방', level: 1});
  expect(screen.queryByRole('log', {name: '공개 채팅 내용'})).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '공개 채팅 열기'}));
  expect(screen.getByRole('region', {name: '공개 채팅'})).toBeInTheDocument();
  expect(await chat().findByText('밤의 등대 보신 분 있나요?')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('region', {name: '활성 시청룸'})).not.toBeInTheDocument();
  expect(screen.getByRole('log', {name: '채팅 내용'})).toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '공개 채팅 닫기'}));
  expect(screen.queryByRole('region', {name: '공개 채팅'})).not.toBeInTheDocument();
});

test('첫 이력을 불러오는 중에 연결되면 한 번 더 조회해 그사이 온 메시지를 보여준다', async () => {
  let release = () => {};
  const held = new Promise<void>(resolve => (release = resolve));
  let requestCount = 0;
  server.use(
    http.get('/api/public-chats', async () => {
      requestCount += 1;
      const history = [...db.publicChats.movie];
      if (requestCount === 1) await held;
      return HttpResponse.json(history);
    }),
  );
  const user = renderApp('/contents');
  await user.click(await screen.findByRole('button', {name: '공개 채팅 열기'}));
  await waitFor(() => expect(requestCount).toBe(1));
  // 서버가 이력을 읽은 뒤, 화면이 구독하기 전에 온 메시지다.
  act(() => {
    db.publicChats.movie.push(toChatMessage(findUser('민지'), '사이에 온 메시지'));
  });
  await waitForSubscription('movie');
  await act(() => new Promise(resolve => setTimeout(resolve, 50)));
  release();
  expect(await chat().findByText('사이에 온 메시지')).toBeInTheDocument();
  expect(requestCount).toBe(2);
});
