import type {MockConnection} from './stompServer';

interface Request {
  connection: MockConnection;
  params: Record<string, string>;
}

export type MockChannel =
  | {kind: 'publish'; pattern: string; handle: (request: Request & {body: unknown}) => void}
  | {kind: 'subscribe'; pattern: string; handle: (request: Request) => boolean}
  | {kind: 'disconnect'; handle: (connection: MockConnection) => void};

/** 화면이 pattern으로 보낸 메시지를 받는다. pattern의 ':이름' 자리는 params로 받는다. */
export const onPublish = <T>(pattern: string, handle: (request: Request & {body: T}) => void): MockChannel => ({
  kind: 'publish',
  pattern,
  handle: request => handle({...request, body: request.body as T}),
});

/** pattern을 구독해도 되는지 정한다. */
export const onSubscribe = (pattern: string, handle: (request: Request) => boolean): MockChannel => ({
  kind: 'subscribe',
  pattern,
  handle,
});

/** 연결이 끊겼을 때 할 일. 시청룸 퇴장 처리에 쓴다. */
export const onDisconnect = (handle: (connection: MockConnection) => void): MockChannel => ({
  kind: 'disconnect',
  handle,
});
