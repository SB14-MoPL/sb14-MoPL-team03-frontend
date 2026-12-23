// Mock 서버는 탭마다 따로 돈다. 두 창이 서로 메시지를 주고받도록 같은 일을 다른 탭에서도 실행한다.
const channel = new BroadcastChannel('mopl-mock');
const tasks = new Map<string, (payload: never) => void>();

/** 부르면 이 탭과 다른 탭에서 모두 실행되는 함수를 만든다. payload는 JSON으로 바꿀 수 있는 값이어야 한다. */
export function inAllTabs<T>(name: string, run: (payload: T) => void) {
  tasks.set(name, run);
  return (payload: T) => {
    run(payload);
    channel.postMessage({name, payload});
  };
}

channel.addEventListener('message', ({data}: MessageEvent<{name: string; payload: never}>) => {
  tasks.get(data.name)?.(data.payload);
});
