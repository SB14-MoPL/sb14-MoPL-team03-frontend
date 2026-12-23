import {useEffect, useEffectEvent} from 'react';
import {listenServerEvent, startRealtime, subscribe} from './realtimeClient';

/** 앱에서 한 번만 쓴다. */
export function useRealtimeConnection() {
  useEffect(() => startRealtime(), []);
}

/**
 * 화면이 열려 있는 동안 STOMP 주소를 듣는다. destination이 null이면 듣지 않는다.
 * onReady는 구독할 때마다(다시 연결됐을 때도) 부른다.
 */
export function useSubscription<T>(destination: string | null, onMessage: (message: T) => void, onReady?: () => void) {
  const handleMessage = useEffectEvent((body: unknown) => onMessage(body as T));
  const handleReady = useEffectEvent(() => onReady?.());
  useEffect(() => {
    if (!destination) return;
    return subscribe(destination, {onMessage: body => handleMessage(body), onReady: () => handleReady()});
  }, [destination]);
}

/** 화면이 열려 있는 동안 SSE 이벤트를 듣는다. onReady는 연결될 때마다 부른다. */
export function useServerEvent<T>(event: string, onMessage: (message: T) => void, onReady?: () => void) {
  const handleMessage = useEffectEvent((body: unknown) => onMessage(body as T));
  const handleReady = useEffectEvent(() => onReady?.());
  useEffect(
    () => listenServerEvent(event, {onMessage: body => handleMessage(body), onReady: () => handleReady()}),
    [event],
  );
}
