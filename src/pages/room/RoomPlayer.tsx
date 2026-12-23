import {type ReactNode, useEffect, useEffectEvent, useState} from 'react';
import type {RoomSnapshot} from '@/apis/rooms';
import type {PlaylistItemDto} from '@/apis/types';
import Button from '@/components/ui/Button';
import {useYouTubePlayer} from '@/components/useYouTubePlayer';
import {DRIFT_LIMIT_MS, getPositionMs, isDrifted} from './playback';

const SYNC_INTERVAL_MS = 5_000;
/** 방장이 조작한 직후에는 조금만 어긋나도 맞춘다. */
const CHANGE_LIMIT_MS = 500;

interface RoomPlayerProps {
  state: RoomSnapshot;
  isHost: boolean;
  onEnded: () => void;
}

export default function RoomPlayer({state, isHost, onEnded}: RoomPlayerProps) {
  const [attempt, setAttempt] = useState(0);
  const {queue, playback} = state;
  const item = queue.find(({id}) => id === playback.itemId);

  if (playback.state === 'ENDED') {
    return (
      <Notice title='영상이 끝났습니다'>
        {isHost ? '다음 영상을 고르거나 방을 종료하세요.' : '방장이 다음 영상을 고를 때까지 기다려 주세요.'}
      </Notice>
    );
  }
  if (!item) {
    return (
      <Notice title='아직 재생할 영상이 없습니다'>
        {isHost ? '아래에 유튜브 링크를 넣거나 플레이리스트를 불러오세요.' : '방장이 영상을 고르고 있습니다.'}
      </Notice>
    );
  }
  return (
    <SyncedPlayer
      key={`${item.id}:${attempt}`}
      item={item}
      state={state}
      isHost={isHost}
      onEnded={onEnded}
      onRetry={() => setAttempt(attempt + 1)}
    />
  );
}

/** 방의 재생 상태를 따라가는 플레이어. 방장도 서버가 보낸 상태를 따른다. */
function SyncedPlayer({
  item,
  state,
  isHost,
  onEnded,
  onRetry,
}: RoomPlayerProps & {item: PlaylistItemDto; onRetry: () => void}) {
  const {playback, clockOffsetMs} = state;
  const isPlaying = playback.state === 'PLAYING';
  // 조작은 방장의 버튼으로만 하므로 플레이어의 버튼과 단축키는 끈다.
  const {boxRef, player, error, isUnplayable} = useYouTubePlayer({
    videoId: item.video.youtubeVideoId,
    playerVars: {controls: 0, disablekb: 1, playsinline: 1, rel: 0},
    onEnded,
  });

  const sync = useEffectEvent((limitMs: number) => {
    if (!player) return;
    const durationMs = item.video.durationSeconds * 1000;
    const expected = getPositionMs(playback, durationMs, Date.now() + clockOffsetMs);
    if (isDrifted(player.getCurrentTime() * 1000, expected, limitMs)) player.seekTo(expected / 1000, true);
    if (isPlaying && expected < durationMs) player.playVideo();
    else player.pauseVideo();
  });
  useEffect(() => {
    sync(CHANGE_LIMIT_MS);
    if (!isPlaying) return;
    const timer = setInterval(() => sync(DRIFT_LIMIT_MS), SYNC_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [player, playback, isPlaying]);

  return (
    <div className='relative aspect-video overflow-hidden rounded-2xl border border-gray-800 bg-gray-950'>
      <div ref={boxRef} className='pointer-events-none size-full' />
      {error && (
        <div
          role='alert'
          className='absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gray-950 px-6 text-center text-body2-m-140 text-gray-300'
        >
          <p>{error}</p>
          {isUnplayable ? (
            <p className='text-gray-400'>
              {isHost ? '아래 재생 목록에서 다른 영상을 골라 주세요.' : '방장이 다른 영상을 고를 때까지 기다려 주세요.'}
            </p>
          ) : (
            <Button variant='secondary' onClick={onRetry}>
              다시 시도
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Notice({title, children}: {title: string; children: ReactNode}) {
  return (
    <div className='flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl border border-gray-800 bg-gray-950 px-6 text-center'>
      <p className='text-title1-b leading-snug'>{title}</p>
      <p className='text-body2-m-140 text-gray-400'>{children}</p>
    </div>
  );
}
