import {http, HttpResponse} from 'msw';
import {findRequester, unauthorized} from '../respond';
import {inAllTabs} from './tabs';

const encoder = new TextEncoder();
const streams = new Set<{userId: string; controller: ReadableStreamDefaultController<Uint8Array>}>();

export const eventStreamHandlers = [
  http.get('/api/sse', ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();

    let stream: typeof streams extends Set<infer T> ? T : never;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        stream = {userId: requester.id, controller};
        streams.add(stream);
        controller.enqueue(encoder.encode(': connected\n\n'));
      },
      cancel() {
        streams.delete(stream);
      },
    });
    return new HttpResponse(body, {headers: {'Content-Type': 'text/event-stream'}});
  }),
];

interface ServerEvent {
  userId: string;
  event: 'notifications' | 'direct-messages';
  data: unknown;
  id?: string;
}

/** 이 탭에서 그 회원이 연결한 SSE로 보낸다. */
export function sendServerEvent({userId, event, data, id = crypto.randomUUID()}: ServerEvent) {
  const chunk = encoder.encode(`id: ${id}\nevent: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  for (const stream of [...streams]) {
    if (stream.userId !== userId) continue;
    try {
      stream.controller.enqueue(chunk);
    } catch {
      streams.delete(stream); // 이미 닫힌 연결
    }
  }
}

/** 모든 탭에서 그 회원에게 보낸다. */
export const broadcastServerEvent = inAllTabs('server-event', sendServerEvent);

/** 재연결을 확인할 때 이 탭의 연결을 모두 끊는다. */
export function dropEventStreams() {
  for (const {controller} of streams) {
    try {
      controller.close();
    } catch {
      // 이미 닫힌 연결
    }
  }
  streams.clear();
}
