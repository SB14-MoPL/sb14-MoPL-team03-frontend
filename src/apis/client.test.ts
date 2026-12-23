import {QueryObserver} from '@tanstack/react-query';
import {http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {useAuthStore} from '@/stores/authStore';
import {signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';
import {client} from './client';
import {createQueryClient} from './queryClient';

const A = 'jisu@example.com';
const B = 'minji@example.com';
const params = {limit: 1, sortBy: 'createdAt', sortDirection: 'DESCENDING'};
const status = () => useAuthStore.getState().status;
const currentEmail = () => useAuthStore.getState().user?.email;
const jwtOf = (email: string) => ({
  userDto: db.users.find(user => user.email === email)!,
  accessToken: 'late-token',
  temporaryPasswordUsed: false,
});

/** 화면이 가진 토큰만 만료된 상태를 만든다. */
function expireToken() {
  signInAs(A);
  db.session!.accessToken = 'rotated-token';
}

/** 해당 경로로 간 요청 수를 센다. */
function countRequests(path: string) {
  const counter = {count: 0};
  server.events.on('request:start', ({request}) => {
    if (new URL(request.url).pathname === path) counter.count += 1;
  });
  return counter;
}

/** 첫 요청의 응답을 붙잡아 두었다가 원할 때 보낸다. 다음 요청부터는 원래 Mock이 받는다. */
function holdOnce(method: 'get' | 'post', path: string, respond: () => Response) {
  let arrive!: () => void;
  let release!: () => void;
  const arrived = new Promise<void>(resolve => (arrive = resolve));
  const released = new Promise<void>(resolve => (release = resolve));
  server.use(
    http[method](
      path,
      async () => {
        arrive();
        await released;
        return respond();
      },
      {once: true},
    ),
  );
  return {arrived, release};
}

test('동시에 401을 받아도 재발급은 한 번만 하고 원래 요청을 다시 보낸다', async () => {
  expireToken();
  const refresh = countRequests('/api/auth/refresh');

  const responses = await Promise.all([1, 2, 3].map(() => client.get('/api/contents', {params})));

  expect(responses.map(response => response.status)).toEqual([200, 200, 200]);
  expect(refresh.count).toBe(1);
  expect(useAuthStore.getState().accessToken).toBe(db.session!.accessToken);
});

test('재발급을 거절당하면 로그아웃한다', async () => {
  signInAs(A);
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

test.each([
  ['로그아웃했으면', () => useAuthStore.getState().clearSession()],
  ['다른 회원으로 로그인했으면', () => signInAs(B)],
])('늦게 401을 받았을 때 그사이 %s 재발급도 재시도도 하지 않는다', async (_, change) => {
  signInAs(A);
  const contents = countRequests('/api/contents');
  const refresh = countRequests('/api/auth/refresh');
  const held = holdOnce('get', '/api/contents', () => new HttpResponse(null, {status: 401}));

  const request = expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});
  await held.arrived;
  change();
  held.release();
  await request;

  expect(contents.count).toBe(1);
  expect(refresh.count).toBe(0);
});

test.each([
  ['로그아웃한', () => useAuthStore.getState().clearSession(), undefined, null],
  ['다른 회원으로 로그인한', () => signInAs(B), B, 'test-token'],
  ['같은 회원으로 다시 로그인한', () => signInAs(A), A, 'test-token'],
])('%s 뒤에 도착한 이전 재발급 성공은 버린다', async (_, change, email, accessToken) => {
  expireToken();
  const contents = countRequests('/api/contents');
  const held = holdOnce('post', '/api/auth/refresh', () => HttpResponse.json(jwtOf(A)));

  const request = expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});
  await held.arrived;
  change();
  held.release();
  await request;

  expect(currentEmail()).toBe(email);
  expect(useAuthStore.getState().accessToken).toBe(accessToken);
  expect(contents.count).toBe(1);
});

test('늦은 재발급 실패가 새 세션을 지우지 않는다', async () => {
  expireToken();
  const held = holdOnce('post', '/api/auth/refresh', () => new HttpResponse(null, {status: 401}));

  const request = expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});
  await held.arrived;
  signInAs(B);
  held.release();
  await request;

  expect(currentEmail()).toBe(B);
});

test('이전 회원의 재발급이 끝나지 않았어도 새 회원은 따로 재발급한다', async () => {
  expireToken();
  const held = holdOnce('post', '/api/auth/refresh', () => new HttpResponse(null, {status: 401}));
  const oldRequest = expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});
  await held.arrived;

  signInAs(B);
  db.session!.accessToken = 'rotated-token';
  const newRequest = client.get('/api/contents', {params});
  // 이전 재발급을 함께 기다리면 여기서 끝나지 않는다.
  await expect(Promise.race([newRequest, new Promise(resolve => setTimeout(resolve, 500))])).resolves.toMatchObject({
    status: 200,
  });
  held.release();
  await oldRequest;

  expect(currentEmail()).toBe(B);
});

test('재발급 응답의 회원이 다르면 그 회원으로 바꾸고 원래 요청은 다시 보내지 않는다', async () => {
  expireToken();
  const contents = countRequests('/api/contents');
  db.session!.userId = jwtOf(B).userDto.id; // 다른 탭에서 계정을 바꿨다

  await expect(client.get('/api/contents', {params})).rejects.toMatchObject({response: {status: 401}});

  expect(currentEmail()).toBe(B);
  expect(contents.count).toBe(1);
});

test.each([
  ['로그아웃하면', () => useAuthStore.getState().clearSession()],
  ['다른 회원으로 로그인하면', () => signInAs(B)],
  [
    '세션이 만료되면',
    async () => {
      db.session = null;
      await client.get('/api/contents', {params}).catch(() => undefined);
    },
  ],
  [
    '재발급으로 회원이 바뀌면',
    async () => {
      db.session = {userId: jwtOf(B).userDto.id, accessToken: 'rotated-token'};
      await client.get('/api/contents', {params}).catch(() => undefined);
    },
  ],
])('%s 캐시와 진행 중인 요청을 비운다', async (_, change) => {
  signInAs(A);
  const queryClient = createQueryClient();
  queryClient.setQueryData(['mine'], 'A의 데이터');
  let signal: AbortSignal | undefined;
  const unsubscribe = new QueryObserver(queryClient, {
    queryKey: ['loading'],
    queryFn: context => {
      signal = context.signal;
      return new Promise(() => undefined);
    },
  }).subscribe(() => undefined);

  await change();

  expect(queryClient.getQueryData(['mine'])).toBeUndefined();
  expect(signal?.aborted).toBe(true);
  unsubscribe();
});

test('같은 회원의 재발급은 캐시를 지우지 않는다', async () => {
  expireToken();
  const queryClient = createQueryClient();
  queryClient.setQueryData(['mine'], 'A의 데이터');

  await client.get('/api/contents', {params});

  expect(queryClient.getQueryData(['mine'])).toBe('A의 데이터');
});
