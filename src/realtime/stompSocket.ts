import {Client, ReconnectionTimeMode} from '@stomp/stompjs';

interface StompSocketOptions {
  url: string;
  /** 연결할 때마다 불러 그때의 최신 토큰을 쓴다. */
  getAccessToken: () => string;
  /** 처음 연결됐을 때와 끊겼다가 다시 연결됐을 때 부른다. */
  onConnect: () => void;
  /** 끊겼을 때 부른다. 닫을 때까지 알아서 다시 연결한다. */
  onDisconnect: () => void;
  /** 서버가 CONNECT를 거절했을 때 보낸 토큰과 함께 부른다. */
  onReject: (sentToken: string) => void;
}

export type StompSocket = ReturnType<typeof openStompSocket>;

/** @stomp/stompjs를 쓰는 유일한 파일. 라이브러리를 바꾸면 여기만 고친다. */
export function openStompSocket({url, getAccessToken, onConnect, onDisconnect, onReject}: StompSocketOptions) {
  let isClosed = false;
  let sentToken = '';
  const client = new Client({
    brokerURL: url,
    beforeConnect: () => {
      sentToken = getAccessToken();
      client.connectHeaders = {Authorization: `Bearer ${sentToken}`};
    },
    connectionTimeout: 10_000,
    reconnectDelay: 1_000,
    maxReconnectDelay: 30_000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    onConnect: () => {
      if (!isClosed) onConnect();
    },
    onWebSocketClose: () => {
      if (!isClosed) onDisconnect();
    },
    onStompError: () => {
      if (!isClosed && !client.connected) onReject(sentToken);
    },
  });
  client.activate();

  return {
    subscribe(destination: string, onMessage: (body: string) => void) {
      const subscription = client.subscribe(destination, message => {
        if (!isClosed) onMessage(message.body);
      });
      return () => {
        if (client.connected) subscription.unsubscribe();
      };
    },
    /** 연결돼 있지 않으면 보내지 않고 false를 돌려준다. */
    publish(destination: string, body: string) {
      if (!client.connected) return false;
      client.publish({destination, body, headers: {'content-type': 'application/json'}});
      return true;
    },
    close() {
      isClosed = true;
      void client.deactivate();
    },
  };
}
