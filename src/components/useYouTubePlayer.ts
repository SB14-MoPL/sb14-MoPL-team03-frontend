import {useEffect, useEffectEvent, useRef, useState} from 'react';
import {loadYouTubeApi, type YouTubePlayer} from './youtubeApi';

const ENDED = 0;
const PLAYING = 1;
/** 영상이 아니라 플레이어에서 난 오류. 다시 만들면 재생될 수 있다. */
const PLAYER_ERROR = 5;

/** YouTube 오류 코드의 이유. https://developers.google.com/youtube/iframe_api_reference#onError */
function describeError(code: number) {
  if (code === 100) return '삭제됐거나 비공개입니다.';
  if (code === 101 || code === 150) return '외부 재생이 막혀 있습니다.';
  return 'YouTube에서 영상을 열지 못했습니다.';
}

interface Options {
  videoId: string;
  playerVars: Record<string, string | number>;
  onEnded?: () => void;
  onPlaying?: () => void;
  /** 재생, 멈춤, 불러오는 중 등 상태가 바뀔 때마다 부른다. */
  onStateChange?: () => void;
  onRateChange?: (player: YouTubePlayer, rate: number) => void;
  onAutoplayBlocked?: () => void;
}

/** boxRef를 붙인 요소 안에 플레이어를 만든다. 영상이 바뀌면 key로 컴포넌트를 새로 만든다. */
export function useYouTubePlayer(options: Options) {
  const {videoId, playerVars, onEnded, onPlaying, onStateChange, onRateChange, onAutoplayBlocked} = options;
  const boxRef = useRef<HTMLDivElement>(null);
  /** 조작할 준비가 된 플레이어 */
  const [player, setPlayer] = useState<YouTubePlayer>();
  const [error, setError] = useState('');
  /** 다시 시도해도 재생할 수 없는 영상인지 */
  const [isUnplayable, setIsUnplayable] = useState(false);
  const getPlayerVars = useEffectEvent(() => playerVars);
  const handleStateChange = useEffectEvent((state: number) => {
    onStateChange?.();
    if (state === ENDED) onEnded?.();
    if (state === PLAYING) onPlaying?.();
  });
  const handleRateChange = useEffectEvent((target: YouTubePlayer, rate: number) => onRateChange?.(target, rate));
  const handleAutoplayBlocked = useEffectEvent(() => onAutoplayBlocked?.());

  useEffect(() => {
    const box = boxRef.current!;
    let created: YouTubePlayer | undefined;
    let isClosed = false;
    loadYouTubeApi()
      .then(({Player}) => {
        if (isClosed) return;
        // 플레이어가 넘긴 요소를 iframe으로 바꾸므로 React가 모르는 요소를 따로 만들어 넘긴다.
        const target = document.createElement('div');
        box.append(target);
        created = new Player(target, {
          videoId,
          width: '100%',
          height: '100%',
          playerVars: getPlayerVars(),
          events: {
            onReady: ({target: ready}) => !isClosed && setPlayer(ready),
            onStateChange: ({data}) => !isClosed && handleStateChange(data),
            onPlaybackRateChange: ({target: changed, data}) => !isClosed && handleRateChange(changed, data),
            onAutoplayBlocked: () => !isClosed && handleAutoplayBlocked(),
            onError: ({data}) => {
              if (isClosed) return;
              if (data === PLAYER_ERROR) {
                setError('플레이어에 문제가 생겨 재생이 멈췄습니다. 다시 시도해 주세요.');
                return;
              }
              setError(`재생할 수 없는 영상입니다. ${describeError(data)}`);
              setIsUnplayable(true);
            },
          },
        });
      })
      .catch(() => !isClosed && setError('플레이어를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    return () => {
      isClosed = true;
      created?.destroy();
      box.replaceChildren();
    };
  }, [videoId]);

  return {boxRef, player, error, isUnplayable};
}
