import {act, renderHook, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {db} from '@/mocks/db';
import {onPublish, onSubscribe} from '@/mocks/realtime/channel';
import {channels} from '@/mocks/realtime/channels';
import {dropEventStreams, sendServerEvent} from '@/mocks/realtime/eventStream';
import {dropConnections, sendToSubscribers} from '@/mocks/realtime/stompServer';
import {useAuthStore} from '@/stores/authStore';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';
import {createEventParser, type StreamEvent} from './eventStream';
import {useRealtimeConnection, useServerEvent, useSubscription} from './hooks';
import {publish} from './realtimeClient';

const JISU = 'jisu@example.com';
const RECONNECT = {timeout: 4000};
const realtime = () => useRealtimeStore.getState();
const waitForConnection = (options = {}) =>
  waitFor(() => {
    expect(realtime().status).toBe('connected');
    expect(realtime().connectionId).toBeTruthy();
  }, options);

beforeEach(() => {
  channels.push(
    onPublish<{content: string}>('/pub/echo/:id', ({connection, params, body}) =>
      sendToSubscribers(`/sub/echo/${params.id}`, `${connection.user.name}: ${body.content}`),
    ),
    onSubscribe('/sub/echo/:id', () => true),
  );
});
afterEach(() => {
  channels.splice(-2);
});

function listen() {
  const messages: string[] = [];
  const events: {id: string}[] = [];
  const onTopicReady = vi.fn();
  const onStreamReady = vi.fn();
  const {unmount} = renderHook(() => {
    useRealtimeConnection();
    useSubscription<string>('/sub/echo/1', message => messages.push(message), onTopicReady);
    useServerEvent<{id: string}>('notifications', event => events.push(event), onStreamReady);
  });
  return {messages, events, onTopicReady, onStreamReady, unmount};
}

test('로그인하면 연결 ID를 받고 구독한 주소의 메시지를 받는다', async () => {
  const {messages} = listen();
  expect(realtime().status).toBe('disconnected');
  expect(publish('/pub/echo/1', {content: '안녕'})).toBe(false);

  act(() => signInAs(JISU));
  await waitForConnection();
  expect(publish('/pub/echo/1', {content: '안녕'})).toBe(true);

  await waitFor(() => expect(messages).toEqual(['지수: 안녕']));
});

test('끊기면 다시 연결해 구독을 되살리고 새 연결 ID를 받는다', async () => {
  signInAs(JISU);
  const {messages, onTopicReady, onStreamReady} = listen();
  await waitForConnection();
  await waitFor(() => expect(onStreamReady).toHaveBeenCalledTimes(1));
  const {connectionId} = realtime();

  act(() => {
    dropConnections();
    dropEventStreams();
  });
  await waitFor(() => expect(realtime()).toEqual({status: 'reconnecting', connectionId: null}));
  await waitForConnection(RECONNECT);

  expect(realtime().connectionId).not.toBe(connectionId);
  expect(onTopicReady).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(onStreamReady).toHaveBeenCalledTimes(2), RECONNECT);
  publish('/pub/echo/1', {content: '다시'});
  await waitFor(() => expect(messages).toEqual(['지수: 다시']));
});

test('같은 ID의 SSE 이벤트는 한 번만 전달하고, 다시 연결할 때 마지막 ID를 보낸다', async () => {
  const lastEventIds: (string | null)[] = [];
  server.events.on('request:start', ({request}) => {
    if (request.url.endsWith('/api/sse')) lastEventIds.push(request.headers.get('Last-Event-ID'));
  });
  signInAs(JISU);
  const {events, onStreamReady} = listen();
  await waitFor(() => expect(onStreamReady).toHaveBeenCalledTimes(1));

  const userId = db.users[0]!.id;
  const send = (id: string) => sendServerEvent({userId, event: 'notifications', data: {id}, id});
  send('evt-1');
  send('evt-1');
  send('evt-2');
  await waitFor(() => expect(events).toEqual([{id: 'evt-1'}, {id: 'evt-2'}]));

  dropEventStreams();
  await waitFor(() => expect(lastEventIds).toEqual([null, 'evt-2']), RECONNECT);
});

test('토큰이 거절되면 재발급한 토큰으로 다시 연결한다', async () => {
  signInAs(JISU);
  db.session!.accessToken = 'rotated-token';
  const {onStreamReady} = listen();

  await waitForConnection(RECONNECT);
  await waitFor(() => expect(onStreamReady).toHaveBeenCalled(), RECONNECT);
  expect(useAuthStore.getState().accessToken).toBe(db.session!.accessToken);
});

test('연결된 뒤 토큰이 재발급되면 연결을 유지하고, 다음에 다시 연결할 때 새 토큰을 쓴다', async () => {
  const sentTokens: (string | null)[] = [];
  server.events.on('request:start', ({request}) => {
    if (request.url.endsWith('/api/sse')) sentTokens.push(request.headers.get('Authorization'));
  });
  signInAs(JISU);
  const {messages, onTopicReady, onStreamReady} = listen();
  await waitForConnection();
  await waitFor(() => expect(onStreamReady).toHaveBeenCalledTimes(1));
  const before = realtime();

  db.session!.accessToken = 'new-token';
  act(() => useAuthStore.setState({accessToken: 'new-token'}));
  publish('/pub/echo/1', {content: '그대로'});
  await waitFor(() => expect(messages).toEqual(['지수: 그대로']));
  expect(realtime()).toEqual(before);
  expect(onTopicReady).toHaveBeenCalledTimes(1);
  expect(sentTokens).toEqual(['Bearer test-token']);

  // Mock 서버는 새 토큰만 받으므로 옛 토큰으로는 다시 연결되지 않는다.
  dropConnections();
  dropEventStreams();
  await waitFor(() => expect(onTopicReady).toHaveBeenCalledTimes(2), RECONNECT);
  await waitFor(() => expect(sentTokens).toEqual(['Bearer test-token', 'Bearer new-token']), RECONNECT);
  expect(useAuthStore.getState().accessToken).toBe('new-token');
});

test('재발급한 토큰도 거절되면 재발급을 되풀이하지 않는다', async () => {
  let refreshCount = 0;
  server.use(
    http.get('/api/sse', () => new HttpResponse(null, {status: 401})),
    http.post('/api/auth/refresh', () => {
      refreshCount += 1;
      db.session!.accessToken = `token-${refreshCount}`;
      return HttpResponse.json({
        userDto: db.users[0],
        accessToken: db.session!.accessToken,
        temporaryPasswordUsed: false,
      });
    }),
  );
  signInAs(JISU);
  listen();

  await waitFor(() => expect(refreshCount).toBe(1));
  await waitForConnection();
  await new Promise(resolve => setTimeout(resolve, 1500));
  expect(refreshCount).toBe(1);
});

test('로그아웃하면 연결을 모두 닫고 다시 연결하지 않는다', async () => {
  signInAs(JISU);
  const {events, messages, onStreamReady} = listen();
  await waitForConnection();
  await waitFor(() => expect(onStreamReady).toHaveBeenCalled());

  act(() => useAuthStore.getState().clearSession());
  expect(realtime()).toEqual({status: 'disconnected', connectionId: null});
  sendToSubscribers('/sub/echo/1', '늦은 메시지');
  sendServerEvent({userId: db.users[0]!.id, event: 'notifications', data: {id: '늦은 알림'}});
  await new Promise(resolve => setTimeout(resolve, 1500));

  expect(realtime().status).toBe('disconnected');
  expect(messages).toEqual([]);
  expect(events).toEqual([]);
});

test('나뉘어 들어온 SSE 글자도 이벤트로 읽는다', () => {
  const events: StreamEvent[] = [];
  const parse = createEventParser(event => events.push(event));
  for (const chunk of [
    ': ping\r\n\r\nid: 1\nev',
    'ent: a\nda',
    'ta: 첫 줄\ndata:둘째 줄\n',
    '\ndata: 다음\r\n\r',
    '\n',
  ]) {
    parse(chunk);
  }
  expect(events).toEqual([
    {id: '1', event: 'a', data: '첫 줄\n둘째 줄'},
    {id: '1', event: 'message', data: '다음'},
  ]);
});
