import {useEffect, useState} from 'react';

/** 남은 시간을 1초마다 줄인다. start에 초를 넘기면 처음부터 다시 센다. */
export function useCountdown() {
  const [seconds, setSeconds] = useState(0);
  const [endsAt, setEndsAt] = useState(0);
  const isRunning = seconds > 0;

  useEffect(() => {
    if (!isRunning) return;
    // 탭이 뒤로 가면 타이머가 늦어지므로 끝나는 시각에서 다시 계산한다.
    const update = () => setSeconds(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [endsAt, isRunning]);

  const start = (duration: number) => {
    setEndsAt(Date.now() + duration * 1000);
    setSeconds(duration);
  };
  return {seconds, start};
}
