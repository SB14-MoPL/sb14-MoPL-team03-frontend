import {ws} from 'msw';
import {findUserByToken} from '../respond';
import type {MockUser} from '../seed';
import {channels} from './channels';
import {inAllTabs} from './tabs';

// 백엔드의 STOMP 서버를 흉내 낸다. 채널은 channels 폴더에 더한다.

export interface MockConnection {
  user: MockUser;
  connectionId: string;
  /** 이 연결이 destination을 구독했으면 보낸다. */
  send: (destination: string, body: unknown) => void;
}

interface OpenConnection extends MockConnection {
  /** 구독 ID → 주소 */
  subscriptions: Map<string, string>;
  close: () => void;
}

const connections = new Set<OpenConnection>();

function encodeFrame(command: string, headers: Record<string, string>, body = '') {
  const lines = Object.entries(headers).map(([name, value]) => `${name}:${value}`);
  return `${[command, ...lines].join('\n')}\n\n${body}\0`;
}

function decodeFrames(text: string) {
  return text
    .split('\0')
    .map(frame => frame.replace(/^[\r\n]+/, ''))
    .filter(Boolean)
    .map(frame => {
      const end = frame.indexOf('\n\n');
      const [command, ...lines] = frame.slice(0, end).split('\n');
      const headers = Object.fromEntries(
        lines.map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).replaceAll('\\c', ':')]),
      );
      return {command, headers, body: frame.slice(end + 2)};
    });
}

/** '/pub/rooms/:roomId/chat' 같은 형식과 주소를 맞춰 본다. */
function matchPath(pattern: string, destination: string) {
  const names = pattern.split('/');
  const values = destination.split('/');
  if (names.length !== values.length) return undefined;
  const params: Record<string, string> = {};
  for (const [i, name] of names.entries()) {
    if (name.startsWith(':')) params[name.slice(1)] = values[i]!;
    else if (name !== values[i]) return undefined;
  }
  return params;
}

function findChannel(kind: 'publish' | 'subscribe', destination: string) {
  for (const channel of channels) {
    const params = channel.kind === kind && matchPath(channel.pattern, destination);
    if (params) return {channel, params};
  }
  console.error(`Mock에 없는 채널입니다: ${kind} ${destination}`);
  return undefined;
}

function handlePublish(connection: OpenConnection, destination: string, body: string) {
  if (destination === '/pub/connections/identify') {
    connection.send('/user/queue/room-control', {type: 'CONNECTED', connectionId: connection.connectionId});
    return;
  }
  const found = findChannel('publish', destination);
  if (found?.channel.kind === 'publish') {
    found.channel.handle({connection, params: found.params, body: JSON.parse(body)});
  }
}

function canSubscribe(connection: OpenConnection, destination: string) {
  if (destination === '/user/queue/room-control') return true;
  const found = findChannel('subscribe', destination);
  return found?.channel.kind === 'subscribe' && found.channel.handle({connection, params: found.params});
}

const socket = ws.link('*/ws');

export const stompHandlers = [
  socket.addEventListener('connection', ({client}) => {
    let connection: OpenConnection | undefined;

    client.addEventListener('message', ({data}) => {
      for (const {command, headers, body} of decodeFrames(String(data))) {
        if (command === 'CONNECT' || command === 'STOMP') {
          const user = findUserByToken(headers.Authorization);
          if (!user) {
            client.send(encodeFrame('ERROR', {message: 'Unauthorized'}));
            client.close();
            return;
          }
          const subscriptions = new Map<string, string>();
          connection = {
            user,
            connectionId: crypto.randomUUID(),
            subscriptions,
            send: (destination, message) => {
              for (const [subscription, subscribed] of subscriptions) {
                if (subscribed !== destination) continue;
                const messageHeaders = {destination, subscription, 'message-id': crypto.randomUUID()};
                client.send(encodeFrame('MESSAGE', messageHeaders, JSON.stringify(message)));
              }
            },
            close: () => client.close(),
          };
          connections.add(connection);
          client.send(encodeFrame('CONNECTED', {version: '1.2', 'heart-beat': '0,0'}));
        } else if (!connection) {
          client.close();
        } else if (command === 'SUBSCRIBE') {
          if (canSubscribe(connection, headers.destination!)) {
            connection.subscriptions.set(headers.id!, headers.destination!);
          }
        } else if (command === 'UNSUBSCRIBE') {
          connection.subscriptions.delete(headers.id!);
        } else if (command === 'SEND') {
          handlePublish(connection, headers.destination!, body);
        } else if (command === 'DISCONNECT') {
          if (headers.receipt) client.send(encodeFrame('RECEIPT', {'receipt-id': headers.receipt}));
        }
      }
    });

    client.addEventListener('close', () => {
      if (!connection) return;
      connections.delete(connection);
      for (const channel of channels) if (channel.kind === 'disconnect') channel.handle(connection);
    });
  }),
];

/** 이 탭에서 destination을 구독한 연결에 보낸다. */
export function sendToSubscribers(destination: string, body: unknown) {
  for (const connection of connections) connection.send(destination, body);
}

/** 모든 탭에서 destination을 구독한 연결에 보낸다. */
export const broadcast = inAllTabs('broadcast', ({destination, body}: {destination: string; body: unknown}) =>
  sendToSubscribers(destination, body),
);

/** 이 탭에 열려 있는 연결인지 */
export const isConnected = (connectionId: string) =>
  [...connections].some(connection => connection.connectionId === connectionId);

/** 이 탭에서 그 회원이 destination을 구독하고 있는지 */
export function isSubscribed(userId: string, destination: string) {
  return [...connections].some(
    ({user, subscriptions}) => user.id === userId && [...subscriptions.values()].includes(destination),
  );
}

/** 재연결을 확인할 때 이 탭의 연결을 모두 끊는다. */
export function dropConnections() {
  for (const connection of [...connections]) connection.close();
}
