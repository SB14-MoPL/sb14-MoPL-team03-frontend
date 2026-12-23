import {waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {expect} from 'vitest';
import {client} from '@/apis/client';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {server} from './setup';

export const waitForConnection = () => waitFor(() => expect(useRealtimeStore.getState().status).toBe('connected'));

/** 화면을 띄우기 전에 부른다. SSE가 연결되면 끝난다. */
export const waitForStream = () =>
  new Promise<void>(resolve => {
    server.events.on('response:mocked', ({request}) => {
      if (request.url.endsWith('/api/sse')) resolve();
    });
  });

/** 이벤트가 화면에 닿거나 재조회가 끝날 때까지 잠깐 기다린다. */
export const settle = () => new Promise(resolve => setTimeout(resolve, 100));

/** 다음 목록 조회의 응답을 지금 데이터로 만들어 두고, release를 부를 때까지 붙잡는다. */
export async function holdNextList(path: string) {
  const params = {limit: 20, sortBy: 'createdAt', sortDirection: 'DESCENDING'};
  const {data} = await client.get(path, {params});
  let arrive!: () => void;
  let release!: () => void;
  const arrived = new Promise<void>(resolve => (arrive = resolve));
  const released = new Promise<void>(resolve => (release = resolve));
  server.use(
    http.get(
      path,
      async () => {
        arrive();
        await released;
        return HttpResponse.json(data);
      },
      {once: true},
    ),
  );
  return {arrived, release};
}
