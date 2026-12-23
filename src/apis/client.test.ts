import {http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {useAuthStore} from '@/stores/authStore';
import {signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';
import {client} from './client';

const params = {limit: 1, sortBy: 'createdAt', sortDirection: 'DESCENDING'};
const status = () => useAuthStore.getState().status;

/** 화면이 가진 토큰만 만료된 상태를 만든다. */
function expireToken() {
  signInAs('jisu@example.com');
  db.session!.accessToken = 'rotated-token';
}

test('동시에 401을 받아도 재발급은 한 번만 하고 원래 요청을 다시 보낸다', async () => {
  expireToken();
  let refreshCount = 0;
  server.events.on('request:start', ({request}) => {
    if (request.url.endsWith('/api/auth/refresh')) refreshCount += 1;
  });

  const responses = await Promise.all([1, 2, 3].map(() => client.get('/api/contents', {params})));

  expect(responses.map(response => response.status)).toEqual([200, 200, 200]);
  expect(refreshCount).toBe(1);
  expect(useAuthStore.getState().accessToken).toBe(db.session!.accessToken);
});

test('재발급을 거절당하면 로그아웃한다', async () => {
  signInAs('jisu@example.com');
  db.session = null;

  await expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});
  expect(status()).toBe('guest');
});

test('재발급 중 서버 오류가 나면 로그인 상태를 유지한다', async () => {
  expireToken();
  server.use(http.post('/api/auth/refresh', () => new HttpResponse(null, {status: 503})));

  await expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});
  expect(status()).toBe('signedIn');
});
