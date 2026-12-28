import clsx from 'clsx';
import {type ReactNode, useEffect, useEffectEvent, useRef, useState} from 'react';
import type {RoomSnapshot} from '@/apis/rooms';
import type {PlaylistItemDto} from '@/apis/types';
import Button from '@/components/ui/Button';
import {useYouTubePlayer} from '@/components/useYouTubePlayer';
import {DRIFT_LIMIT_MS, getPositionMs, isAtEnd, isDrifted} from './playback';
import {PlayerWatcher} from './playerWatcher';
import type {SendCommand} from './usePlaybackControl';

const SYNC_INTERVAL_MS = 5_000;
/** 방장이 조작한 직후에는 조금만 어긋나도 맞춘다. */
const CHANGE_LIMIT_MS = 500;
/** 재생을 요청하고 이만큼 지나도 시작하지 않으면 브라우저가 막은 것으로 본다. */
const START_TIMEOUT_MS = 3_000;
/** 방장이 영상 안에서 조작했는지 살피는 간격 */
const WATCH_INTERVAL_MS = 100;
/** 시작 전, 멈춤, 준비됨. 재생 중이거나 불러오는 중이면 기다린다. */
const STOPPED_STATES = [-1, 2, 5];

interface RoomPlayerProps {
  state: RoomSnapshot;
  isHost: boolean;
  isSending: boolean;
  /** 거절됐거나 응답이 없었던 명령의 수 */
  failureCount: number;
  onSend: SendCommand;
  onEnded: () => void;
}

export default function RoomPlayer(props: RoomPlayerProps) {
  const {state, isHost} = props;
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
  return <SyncedPlayer key={`${item.id}:${attempt}`} {...props} item={item} onRetry={() => setAttempt(attempt + 1)} />;
}

/**
 * 방의 재생 상태를 따라가는 플레이어. 방장도 서버가 보낸 상태를 따른다.
 * 방장이 영상 안에서 직접 조작하면 잠시 플레이어를 두고, 방의 상태가 플레이어와 같아지도록 명령을 보낸다.
 */
function SyncedPlayer({
  item,
  state,
  isHost,
  isSending,
  failureCount,
  onSend,
  onEnded,
  onRetry,
}: RoomPlayerProps & {item: PlaylistItemDto; onRetry: () => void}) {
  const {playback, clockOffsetMs} = state;
  const isPlaying = playback.state === 'PLAYING';
  /** 이 기기에서 재생이 시작되지 않았는지. 새로고침해서 돌아오면 브라우저가 자동 재생을 막을 수 있다. */
  const [isBlocked, setIsBlocked] = useState(false);
  const watcherRef = useRef<PlayerWatcher>(null);
  /** 상태를 판단하는 동안 미룬 맞추기의 허용 오차 */
  const delayedLimitRef = useRef<number>(undefined);
  const handledFailureRef = useRef(failureCount);
  // 방장은 영상 안의 버튼과 단축키로도 조작한다. 참여자는 조작할 수 없으므로 끈다.
  const {boxRef, player, error, isUnplayable} = useYouTubePlayer({
    videoId: item.video.youtubeVideoId,
    playerVars: {controls: isHost ? 1 : 0, disablekb: isHost ? 0 : 1, playsinline: 1, rel: 0},
    onStateChange: () => isHost && watcherRef.current?.notify(),
    // 재생 속도를 바꾸는 명령은 없다. 방장만 빨라지면 방과 어긋나므로 되돌린다.
    onRateChange: (target, rate) => rate !== 1 && target.setPlaybackRate(1),
    onEnded,
    onPlaying: () => setIsBlocked(false),
    onAutoplayBlocked: () => setIsBlocked(true),
  });
  const durationMs = item.video.durationSeconds * 1000;
  const getExpected = () => getPositionMs(playback, durationMs, Date.now() + clockOffsetMs);

  /** 플레이어를 방의 상태에 맞춘다. 방장이 직접 조작하는 중이면 건드리지 않고 조작이 끝난 뒤 watch가 맞춘다. */
  const sync = useEffectEvent((limitMs: number) => {
    const watcher = watcherRef.current;
    if (!watcher || watcher.isLeading) return;
    if (watcher.isSettling) {
      delayedLimitRef.current = Math.min(delayedLimitRef.current ?? Infinity, limitMs);
      return;
    }
    delayedLimitRef.current = undefined;
    const expected = getExpected();
    const seekMs = isDrifted(watcher.positionMs, expected, limitMs) ? expected : undefined;
    watcher.follow(isPlaying && !isAtEnd(expected, durationMs), seekMs);
  });

  /** 방의 상태를 방장의 플레이어와 같게 만드는 다음 명령. 이미 같으면 undefined다. */
  const getNextCommand = (watcher: PlayerWatcher): Parameters<SendCommand>[0] | undefined => {
    if (watcher.isPaused && isPlaying) return {action: 'PAUSE'};
    const {positionMs} = watcher;
    if (watcher.hasSeeked && isDrifted(positionMs, getExpected(), CHANGE_LIMIT_MS)) {
      return {action: 'SEEK', positionMs: Math.round(Math.min(Math.max(positionMs, 0), durationMs || Infinity))};
    }
    if (watcher.isPlaying && !isPlaying) return {action: playback.positionMs > 0 ? 'RESUME' : 'PLAY'};
    return undefined;
  };

  const watch = useEffectEvent(() => {
    const watcher = watcherRef.current;
    if (!watcher) return;
    if (handledFailureRef.current !== failureCount) {
      // 거절됐거나 응답이 없었다. 밀린 조작까지 버리고 서버가 알려 준 상태로 돌아간다.
      handledFailureRef.current = failureCount;
      watcher.release();
      sync(CHANGE_LIMIT_MS);
      return;
    }
    watcher.observe();
    if (watcher.isSettling) return;
    if (!watcher.isLeading) {
      if (delayedLimitRef.current !== undefined) sync(delayedLimitRef.current);
      return;
    }
    // 앞 명령의 응답을 받아 새 버전을 알아야 다음 명령을 보낼 수 있다. 그사이의 조작은 마지막 결과만 보낸다.
    if (isSending) return;
    const command = getNextCommand(watcher);
    if (command) {
      if (onSend(command) && command.action === 'SEEK') watcher.hasSeeked = false;
    } else if (watcher.isEnded && isPlaying) {
      // 끝으로 옮겼는데 앞 명령을 기다리느라 끝났다고 알리지 못했다. 다시 맞추면 처음부터 재생되므로 지금 알린다.
      watcher.release();
      onEnded();
    } else if (!watcher.isBuffering) {
      watcher.release();
      // 명령이 오가는 동안 방장이 조금 앞서간 것은 다음 확인까지 둔다. 바로 맞추면 영상이 되감긴다.
      sync(isPlaying ? DRIFT_LIMIT_MS : CHANGE_LIMIT_MS);
    }
  });

  const checkStarted = useEffectEvent(() => {
    if (!player || isAtEnd(getExpected(), durationMs)) return;
    if (watcherRef.current?.isLeading) return;
    if (STOPPED_STATES.includes(player.getPlayerState())) setIsBlocked(true);
  });
  // 아래에서 바로 쓰므로 맞추기 전에 만든다.
  useEffect(() => {
    if (!player) return;
    watcherRef.current = new PlayerWatcher(player);
    const timer = isHost ? setInterval(() => watch(), WATCH_INTERVAL_MS) : undefined;
    return () => {
      clearInterval(timer);
      watcherRef.current = null;
    };
  }, [player, isHost]);
  useEffect(() => {
    sync(CHANGE_LIMIT_MS);
    if (!isPlaying) return;
    const startTimer = setTimeout(() => checkStarted(), START_TIMEOUT_MS);
    const syncTimer = setInterval(() => sync(DRIFT_LIMIT_MS), SYNC_INTERVAL_MS);
    return () => {
      clearTimeout(startTimer);
      clearInterval(syncTimer);
    };
  }, [player, playback, isPlaying]);

  // 누른 동작 안에서 재생해야 브라우저가 허용한다. 방에는 알리지 않고 이 기기만 방의 위치로 맞춘다.
  const startHere = () => {
    watcherRef.current?.release();
    watcherRef.current?.follow(true, getExpected());
  };

  return (
    <div className='relative aspect-video overflow-hidden rounded-2xl border border-gray-800 bg-gray-950'>
      <div ref={boxRef} className={clsx('size-full', !isHost && 'pointer-events-none')} />
      {isBlocked && isPlaying && !error && (
        <div className='absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 px-6 text-center text-body2-m-140 text-gray-100'>
          <p role='status'>이 기기에서 영상이 시작되지 않았습니다. 브라우저가 자동 재생을 막았을 수 있습니다.</p>
          <Button onClick={startHere}>이 기기에서 재생</Button>
        </div>
      )}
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
