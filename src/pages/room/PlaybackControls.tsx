import {useEffect, useEffectEvent, useState} from 'react';
import type {RoomSnapshot} from '@/apis/rooms';
import {formatDuration} from '@/components/formatDuration';
import Button from '@/components/ui/Button';
import {getPositionMs, isAtEnd} from './playback';
import type {SendCommand} from './usePlaybackControl';

const JUMP_MS = 10_000;

interface PlaybackControlsProps {
  state: RoomSnapshot;
  isHost: boolean;
  isSending: boolean;
  onSend: SendCommand;
  onEnded: () => void;
}

/** 현재 위치와 방장의 재생 버튼 */
export default function PlaybackControls({state, isHost, isSending, onSend, onEnded}: PlaybackControlsProps) {
  const {queue, playback, clockOffsetMs} = state;
  const index = queue.findIndex(({id}) => id === playback.itemId);
  const item = queue[index];
  const durationMs = (item?.video.durationSeconds ?? 0) * 1000;
  const isPlaying = playback.state === 'PLAYING';
  const isEnded = playback.state === 'ENDED';

  const [now, setNow] = useState(() => Date.now());
  /** 옮기는 중인 위치. 손을 뗄 때 보낸다. */
  const [draft, setDraft] = useState<number>();
  const position = getPositionMs(playback, durationMs, now + clockOffsetMs);

  const tick = useEffectEvent(() => {
    const current = Date.now();
    setNow(current);
    if (isAtEnd(getPositionMs(playback, durationMs, current + clockOffsetMs), durationMs)) onEnded();
  });
  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => tick(), 500);
    return () => clearInterval(timer);
  }, [isPlaying]);

  if (!item) return !isHost && <HostOnlyNote />;

  const seek = (positionMs: number) =>
    onSend({action: 'SEEK', positionMs: Math.round(Math.min(Math.max(positionMs, 0), durationMs || Infinity))});
  const jump = (offsetMs: number) => seek(getPositionMs(playback, durationMs, Date.now() + clockOffsetMs) + offsetMs);
  const commitDraft = () => {
    if (draft === undefined) return;
    seek(draft);
    setDraft(undefined);
  };
  const shown = draft ?? position;

  return (
    <>
      <div className='flex items-center gap-3 text-body3-m text-gray-300 tabular-nums'>
        <span>{formatDuration(shown / 1000)}</span>
        <input
          type='range'
          aria-label='재생 위치'
          aria-valuetext={formatDuration(shown / 1000)}
          min={0}
          max={durationMs}
          step={1000}
          value={shown}
          disabled={!isHost || isEnded || durationMs === 0}
          onChange={event => setDraft(Number(event.target.value))}
          onPointerUp={commitDraft}
          onKeyUp={commitDraft}
          onBlur={commitDraft}
          className='min-w-0 flex-1 accent-pink-600'
        />
        <span>{formatDuration(item.video.durationSeconds)}</span>
      </div>
      {isHost ? (
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            disabled={isSending}
            onClick={() =>
              onSend({action: isPlaying ? 'PAUSE' : playback.positionMs > 0 && !isEnded ? 'RESUME' : 'PLAY'})
            }
          >
            {isPlaying ? '일시정지' : isEnded ? '처음부터 재생' : '재생'}
          </Button>
          <Button variant='secondary' disabled={isSending || isEnded} onClick={() => jump(-JUMP_MS)}>
            10초 뒤로
          </Button>
          <Button variant='secondary' disabled={isSending || isEnded} onClick={() => jump(JUMP_MS)}>
            10초 앞으로
          </Button>
          <Button variant='secondary' disabled={isSending || index === 0} onClick={() => onSend({action: 'PREVIOUS'})}>
            이전 영상
          </Button>
          <Button
            variant='secondary'
            disabled={isSending || index === queue.length - 1}
            onClick={() => onSend({action: 'NEXT'})}
          >
            다음 영상
          </Button>
        </div>
      ) : (
        <HostOnlyNote />
      )}
    </>
  );
}

function HostOnlyNote() {
  return <p className='text-body3-m-150 text-gray-500'>재생은 방장이 조작합니다.</p>;
}
