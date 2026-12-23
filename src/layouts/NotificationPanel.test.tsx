import {screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {notify} from '@/mocks/notify';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd, server} from '@/test/setup';

const JISU = 'jisu@example.com';
const follow = (content: string) => notify({userId: db.users[0]!.id, kind: 'FOLLOW', title: '새 팔로워', content});
const waitForConnection = () => waitFor(() => expect(useRealtimeStore.getState().status).toBe('connected'));

test('새 알림이 오면 새로고침 없이 안 읽은 개수가 바뀐다', async () => {
  signInAs(JISU);
  renderApp('/contents');
  expect(await screen.findByRole('button', {name: '알림, 안 읽음 3개'})).toHaveTextContent('3');
  await waitForConnection();

  follow('하린님이 팔로우했습니다.');

  expect(await screen.findByRole('button', {name: '알림, 안 읽음 4개'})).toBeInTheDocument();
});

test('알림함을 열면 모두 읽음이 되고, 연 뒤에 온 알림은 안 읽음으로 남는다', async () => {
  signInAs(JISU);
  const user = renderApp('/contents');
  await user.click(await screen.findByRole('button', {name: '알림, 안 읽음 3개'}));

  const panel = screen.getByRole('dialog', {name: /알림/});
  expect(await within(panel).findByText('민지님이 팔로우했습니다.')).toBeInTheDocument();
  expect(within(panel).queryByRole('link')).not.toBeInTheDocument();
  expect(await screen.findByRole('button', {name: '알림'})).toBeInTheDocument();
  await waitForConnection();

  follow('하린님이 팔로우했습니다.');
  expect(await within(panel).findByText('하린님이 팔로우했습니다.')).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '알림, 안 읽음 1개'})).toBeInTheDocument();

  await user.click(within(panel).getByRole('button', {name: '닫기'}));
  await user.click(screen.getByRole('button', {name: '알림, 안 읽음 1개'}));
  expect(await screen.findByRole('button', {name: '알림'})).toBeInTheDocument();
});

test('끝까지 내리면 이전 알림을 이어서 불러온다', async () => {
  signInAs(JISU);
  const user = renderApp('/playlists');
  await user.click(await screen.findByRole('button', {name: /^알림/}));
  await screen.findByText('민지님이 팔로우했습니다.');
  const last = '서연님이 "함께 보는 밤 1회"를 열었습니다.';
  expect(screen.queryByText(last)).not.toBeInTheDocument();

  await waitFor(() => {
    scrollToEnd();
    expect(screen.getByText(last)).toBeInTheDocument();
  });
});

test('알림이 없으면 없다고 알린다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/playlists');
  await user.click(await screen.findByRole('button', {name: '알림'}));
  expect(await screen.findByText('알림이 없습니다.')).toBeInTheDocument();
});

test('불러오지 못하면 오류를 보여주고, 다시 시도하면 불러와 읽음으로 바꾼다', async () => {
  let isBroken = true;
  server.use(
    http.get('/api/notifications', () => {
      if (isBroken) return HttpResponse.json({message: '알림을 불러오지 못했습니다.'}, {status: 400});
    }),
  );
  signInAs(JISU);
  const user = renderApp('/playlists');
  await user.click(await screen.findByRole('button', {name: '알림'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('알림을 불러오지 못했습니다.');

  isBroken = false;
  await user.click(screen.getByRole('button', {name: '다시 시도'}));
  expect(await screen.findByText('민지님이 팔로우했습니다.')).toBeInTheDocument();
  await waitFor(() => expect(db.notifications.every(({isRead}) => isRead)).toBe(true));
});
