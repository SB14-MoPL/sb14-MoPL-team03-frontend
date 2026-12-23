import {renewRejectedToken} from '@/apis/client';
import {useAuthStore} from '@/stores/authStore';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {openEventStream, type StreamEvent} from './eventStream';
import {openStompSocket, type StompSocket} from './stompSocket';

/** 개인 채널. 연결 ID와 실패한 명령의 오류가 여기로 온다. */
export const ROOM_CONTROL = '/user/queue/room-control';

export interface Listener {
  onMessage: (body: unknown) => void;
  /** 받을 준비가 됐을 때마다(다시 연결됐을 때도) 부른다. 그사이 놓친 데이터를 여기서 다시 조회한다. */
  onReady?: () => void;
}

const MAX_SEEN_EVENTS = 500;
const RENEW_INTERVAL = 60_000;

/** STOMP 주소별로 듣는 곳. 같은 주소를 여러 곳에서 들어도 서버에는 한 번만 구독한다. */
const topics = new Map<string, {listeners: Set<Listener>; stop?: () => void}>();
/** SSE 이벤트 이름별로 듣는 곳 */
const eventListeners = new Map<string, Set<Listener>>();

let socket: StompSocket | null = null;
let stream: {close: () => void} | null = null;
let isStreamOpen = false;
let lastEventId = '';
let seenEventIds = new Set<string>();
/** 거절당해 재발급을 요청한 시각. 새 토큰도 거절될 때 재발급을 쉬지 않고 되풀이하지 않게 한다. */
let renewedAt = {socket: -Infinity, stream: -Infinity};

const {setState: setStatus} = useRealtimeStore;

function notify(listeners: Iterable<Listener>, body: string) {
  const value: unknown = JSON.parse(body);
  for (const listener of [...listeners]) listener.onMessage(value);
}

function subscribeTopic(destination: string) {
  const topic = topics.get(destination);
  if (!topic || !socket) return;
  topic.stop = socket.subscribe(destination, body => notify(topic.listeners, body));
  for (const listener of [...topic.listeners]) listener.onReady?.();
}

function handleEvent({id, event, data}: StreamEvent) {
  if (id) {
    if (seenEventIds.has(id)) return;
    seenEventIds.add(id);
    if (seenEventIds.size > MAX_SEEN_EVENTS) seenEventIds.delete(seenEventIds.values().next().value!);
    lastEventId = id;
  }
  notify(eventListeners.get(event) ?? [], data);
}

const getAccessToken = () => useAuthStore.getState().accessToken ?? '';

/** 재발급에 성공하면 토큰이 바뀌고, startRealtime이 그것을 보고 바로 다시 연결한다. */
function handleReject(kind: keyof typeof renewedAt, sentToken: string) {
  // 그사이 토큰이 바뀌었으면 다음에 다시 연결할 때 새 토큰을 쓴다.
  if (sentToken !== getAccessToken() || performance.now() - renewedAt[kind] < RENEW_INTERVAL) return;
  renewedAt[kind] = performance.now();
  void renewRejectedToken(sentToken, useAuthStore.getState().sessionId);
}

function openSocket(status: 'connecting' | 'reconnecting') {
  socket?.close();
  setStatus({status, connectionId: null});
  socket = openStompSocket({
    url: `${window.location.origin.replace(/^http/, 'ws')}/ws`,
    getAccessToken,
    onConnect: () => {
      setStatus({status: 'connected'});
      for (const destination of [...topics.keys()]) subscribeTopic(destination);
      publish('/pub/connections/identify', {});
    },
    onDisconnect: () => setStatus({status: 'reconnecting', connectionId: null}),
    onReject: sentToken => handleReject('socket', sentToken),
  });
}

function openStream() {
  stream?.close();
  stream = openEventStream({
    url: `${window.location.origin}/api/sse`,
    getAccessToken,
    getLastEventId: () => lastEventId,
    onOpen: () => {
      isStreamOpen = true;
      for (const listeners of [...eventListeners.values()]) {
        for (const listener of [...listeners]) listener.onReady?.();
      }
    },
    onClose: () => {
      isStreamOpen = false;
    },
    onEvent: handleEvent,
    onReject: sentToken => handleReject('stream', sentToken),
  });
}

function connect() {
  if (!getAccessToken()) return;
  openSocket('connecting');
  openStream();
}

/** 모두 닫고 앞 세션의 기록을 지운다. */
function disconnect() {
  socket?.close();
  stream?.close();
  socket = null;
  stream = null;
  isStreamOpen = false;
  for (const topic of topics.values()) topic.stop = undefined;
  setStatus({status: 'disconnected', connectionId: null});
  lastEventId = '';
  seenEventIds = new Set();
  renewedAt = {socket: -Infinity, stream: -Infinity};
}

/** 로그인한 동안 WebSocket과 SSE를 연결해 둔다. 돌려받은 함수를 부르면 모두 닫는다. */
export function startRealtime() {
  const stopControl = subscribe(ROOM_CONTROL, {
    onMessage: body => {
      const message = body as {type?: string; connectionId?: string};
      if (message.type === 'CONNECTED') setStatus({connectionId: message.connectionId ?? null});
    },
  });
  const stopAuth = useAuthStore.subscribe((state, previous) => {
    if (state.sessionId !== previous.sessionId) {
      disconnect();
      connect();
    } else if (state.accessToken !== previous.accessToken) {
      // 연결이 끊기면 시청룸에서 나가게 되므로 살아 있는 연결은 그대로 둔다. 끊겨 있던 것만 새 토큰으로 바로 연결한다.
      if (useRealtimeStore.getState().status !== 'connected') openSocket('reconnecting');
      if (!isStreamOpen) openStream();
    }
  });
  connect();

  return () => {
    stopAuth();
    stopControl();
    disconnect();
  };
}

/** STOMP 주소를 듣는다. 연결 전에 불러도 되고, 다시 연결되면 알아서 다시 구독한다. */
export function subscribe(destination: string, listener: Listener) {
  const topic = topics.get(destination) ?? {listeners: new Set<Listener>()};
  topics.set(destination, topic);
  topic.listeners.add(listener);
  if (useRealtimeStore.getState().status === 'connected') {
    if (topic.stop) listener.onReady?.();
    else subscribeTopic(destination);
  }

  return () => {
    topic.listeners.delete(listener);
    if (topic.listeners.size > 0) return;
    topic.stop?.();
    if (topics.get(destination) === topic) topics.delete(destination);
  };
}

/** STOMP로 보낸다. 연결돼 있지 않으면 보내지 않고 false를 돌려준다. */
export function publish(destination: string, body: unknown) {
  return socket?.publish(destination, JSON.stringify(body)) ?? false;
}

/** SSE 이벤트를 듣는다. 같은 ID의 이벤트는 한 번만 온다. */
export function listenServerEvent(event: string, listener: Listener) {
  const listeners = eventListeners.get(event) ?? new Set<Listener>();
  eventListeners.set(event, listeners);
  listeners.add(listener);
  if (isStreamOpen) listener.onReady?.();
  return () => {
    listeners.delete(listener);
  };
}
