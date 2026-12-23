import {screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {expect, test, vi} from 'vitest';
import {client} from '@/apis/client';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

test('화면을 그리다 오류가 나도 메뉴는 남고 다른 메뉴로 이동하면 회복한다', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  server.use(http.get('/api/contents', () => HttpResponse.json({data: [null], hasNext: false})));
  signInAs('jisu@example.com');
  const user = renderApp('/contents');

  expect(await screen.findByRole('alert')).toHaveTextContent('화면을 표시하지 못했습니다');
  await user.click(screen.getByRole('link', {name: '플레이리스트'}));

  expect(await screen.findByRole('heading', {name: '플레이리스트'})).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  vi.restoreAllMocks();
});

test('다른 탭에서 계정이 바뀌면 열려 있던 화면도 새 회원의 데이터로 다시 그린다', async () => {
  signInAs('jisu@example.com');
  const content = db.contents.find(({title}) => title === '골목 탐정단')!; // 지수가 리뷰를 쓴 작품
  const user = renderApp(`/contents/${content.id}`);
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  expect(await screen.findByRole('heading', {name: '내 리뷰'})).toBeInTheDocument();

  db.session = {userId: db.users[1]!.id, accessToken: 'other-tab-token'};
  await client.get('/api/contents').catch(() => undefined);

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  expect(await screen.findByText('이웃들 대화가 재미있습니다.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', {name: '내 리뷰'})).not.toBeInTheDocument();
});

test('Mock에 없는 API는 이름을 알려 주는 오류로 실패한다', async () => {
  await expect(client.get('/api/unknown')).rejects.toMatchObject({
    response: {status: 501, data: {message: 'Mock에 없는 API입니다: GET /api/unknown'}},
  });
});

test('화면을 옮기면 맨 위에서 시작한다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/contents');
  await screen.findByRole('heading', {name: '콘텐츠 같이 보기'});
  const main = screen.getByRole('main');
  main.scrollTop = 500;
  await user.click(screen.getByRole('link', {name: '플레이리스트'}));
  await screen.findByRole('heading', {name: '플레이리스트', level: 1});
  expect(main.scrollTop).toBe(0);
});
