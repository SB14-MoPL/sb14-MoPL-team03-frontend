import {useEffect, useState} from 'react';

interface HostAwayNoticeProps {
  /** 방장이 돌아와야 하는 서버 시각 */
  deadline: string;
  clockOffsetMs: number;
}

/** 방장의 연결이 끊긴 동안 남은 시간을 센다. 시간이 지나면 서버가 방을 끝낸다. */
export default function HostAwayNotice({deadline, clockOffsetMs}: HostAwayNoticeProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.ceil((Date.parse(deadline) - now - clockOffsetMs) / 1000));

  return (
    <p className='rounded-xl border border-gray-700 bg-gray-800/50 px-4 py-3.5 text-body2-m-140 text-gray-200'>
      방장의 연결이 끊겨 영상을 멈추고 기다립니다. <b className='text-pink-400 tabular-nums'>{seconds}</b>초 안에
      돌아오지 않으면 방이 종료됩니다.
    </p>
  );
}
