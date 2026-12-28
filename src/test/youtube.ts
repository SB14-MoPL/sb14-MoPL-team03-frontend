import {act} from '@testing-library/react';
import {vi} from 'vitest';
import type {YouTubeApi, YouTubePlayer} from '@/components/youtubeApi';

type Options = ConstructorParameters<YouTubeApi['Player']>[1];

/** 화면이 만든 플레이어. 만든 순서대로 쌓인다. */
let players: {
  videoId: string;
  playerVars: Options['playerVars'];
  seconds: number;
  state: number;
  player: YouTubePlayer;
  events: NonNullable<Options['events']>;
}[] = [];
export const lastPlayer = () => players.at(-1)!;

/** 브라우저가 자동 재생을 막는 방식. silent는 막고도 알려 주지 않는다. */
let autoplay: 'allowed' | 'blocked' | 'silent' = 'allowed';
export const setAutoplay = (value: typeof autoplay) => (autoplay = value);

/** 영상을 재생하지 않고 화면이 시킨 대로 값만 바꾸는 플레이어를 넣는다. 상태가 바뀐 것은 changeState로 알린다. */
export function installYouTube() {
  players = [];
  autoplay = 'allowed';
  window.YT = {
    Player: class {
      constructor(_element: HTMLElement, {videoId, playerVars, events = {}}: Options) {
        const entry = {
          videoId,
          playerVars,
          seconds: 0,
          state: -1,
          events,
          player: {
            playVideo: vi.fn(() => {
              if (autoplay === 'blocked') events.onAutoplayBlocked?.();
              if (autoplay === 'allowed') entry.state = 1;
            }),
            pauseVideo: vi.fn(() => void (entry.state = 2)),
            seekTo: vi.fn((seconds: number) => void (entry.seconds = seconds)),
            getCurrentTime: () => entry.seconds,
            getPlayerState: () => entry.state,
            setPlaybackRate: vi.fn(),
            destroy: vi.fn(),
          },
        };
        players.push(entry);
        queueMicrotask(() => events.onReady?.({target: entry.player}));
        return entry.player;
      }
    } as unknown as YouTubeApi['Player'],
  };
}

export function uninstallYouTube() {
  delete window.YT;
}

/** 영상 안에서 상태가 바뀐 것처럼 알린다. -1 시작 전, 0 끝남, 1 재생 중, 2 멈춤, 3 불러오는 중 */
export function changeState(state: number, seconds = lastPlayer().seconds) {
  const entry = lastPlayer();
  act(() => {
    entry.state = state;
    entry.seconds = seconds;
    entry.events.onStateChange?.({target: entry.player, data: state});
  });
}
