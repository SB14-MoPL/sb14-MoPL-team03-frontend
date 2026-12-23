export interface StreamEvent {
  id: string;
  event: string;
  data: string;
}

interface EventStreamOptions {
  url: string;
  /** 연결할 때마다 불러 그때의 최신 토큰을 쓴다. */
  getAccessToken: () => string;
  /** 마지막으로 받은 이벤트 ID. 다시 연결할 때 서버에 알린다. */
  getLastEventId: () => string;
  /** 처음 연결됐을 때와 끊겼다가 다시 연결됐을 때 부른다. */
  onOpen: () => void;
  /** 끊겼을 때 부른다. 닫을 때까지 알아서 다시 연결한다. */
  onClose: () => void;
  onEvent: (event: StreamEvent) => void;
  /** 서버가 401로 거절했을 때 보낸 토큰과 함께 부른다. */
  onReject: (sentToken: string) => void;
}

const MIN_DELAY = 1_000;
const MAX_DELAY = 30_000;

/** SSE 연결. EventSource는 Authorization 헤더를 보낼 수 없어 fetch로 읽는다. */
export function openEventStream(options: EventStreamOptions) {
  const {url, getAccessToken, getLastEventId, onOpen, onClose, onEvent, onReject} = options;
  const controller = new AbortController();
  const {signal} = controller;
  let delay = MIN_DELAY;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function read() {
    const accessToken = getAccessToken();
    const lastEventId = getLastEventId();
    const response = await fetch(url, {
      signal,
      cache: 'no-store',
      headers: {
        Accept: 'text/event-stream',
        Authorization: `Bearer ${accessToken}`,
        ...(lastEventId && {'Last-Event-ID': lastEventId}),
      },
    });
    if (signal.aborted) return;
    if (response.status === 401) return onReject(accessToken);
    if (!response.ok || !response.body) return;

    delay = MIN_DELAY;
    onOpen();
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parse = createEventParser(onEvent);
    while (!signal.aborted) {
      const {done, value} = await reader.read();
      if (done || signal.aborted) return;
      parse(decoder.decode(value, {stream: true}));
    }
  }

  async function run() {
    // 연결 실패도 연결이 끝난 것과 똑같이 다시 연결한다.
    await read().catch(() => undefined);
    if (signal.aborted) return;
    onClose();
    timer = setTimeout(() => void run(), delay);
    delay = Math.min(delay * 2, MAX_DELAY);
  }
  void run();

  return {
    close() {
      controller.abort();
      clearTimeout(timer);
    },
  };
}

/** 나뉘어 들어오는 text/event-stream 글자를 이벤트로 바꾼다. */
export function createEventParser(onEvent: (event: StreamEvent) => void) {
  let buffer = '';
  let id = '';
  let event = '';
  let data: string[] = [];

  function readLine(line: string) {
    if (line === '') {
      if (data.length > 0) onEvent({id, event: event || 'message', data: data.join('\n')});
      event = '';
      data = [];
      return;
    }
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    // 콜론으로 시작하는 줄은 연결 유지용 주석이라 field가 비어 있다.
    if (field === 'id') id = value;
    if (field === 'event') event = value;
    if (field === 'data') data.push(value);
  }

  return (chunk: string) => {
    const lines = (buffer + chunk).split('\n');
    buffer = lines.pop()!;
    for (const line of lines) readLine(line.replace(/\r$/, ''));
  };
}
