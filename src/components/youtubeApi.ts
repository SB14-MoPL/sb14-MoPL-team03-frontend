/** 재생과 멈춤, 위치 이동 등 여기서 쓰는 만큼만 적은 YouTube IFrame Player API 타입 */
export interface YouTubePlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  /** -1 시작 전, 0 끝남, 1 재생 중, 2 멈춤, 3 불러오는 중, 5 준비됨 */
  getPlayerState: () => number;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
}

interface YouTubePlayerOptions {
  videoId: string;
  width?: string;
  height?: string;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: {target: YouTubePlayer}) => void;
    onStateChange?: (event: {target: YouTubePlayer; data: number}) => void;
    onPlaybackRateChange?: (event: {target: YouTubePlayer; data: number}) => void;
    /** 브라우저가 자동 재생을 막았다. 알려 주지 않는 브라우저도 있다. */
    onAutoplayBlocked?: () => void;
    onError?: (event: {data: number}) => void;
  };
}

export interface YouTubeApi {
  Player: new (element: HTMLElement, options: YouTubePlayerOptions) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: Partial<YouTubeApi>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const SCRIPT_URL = 'https://www.youtube.com/iframe_api';
let loading: Promise<YouTubeApi> | null = null;

/** YouTube 플레이어 스크립트를 한 번만 불러온다. 실패하면 다음에 부를 때 다시 시도한다. */
export function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT as YouTubeApi);
  loading ??= new Promise<YouTubeApi>((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT as YouTubeApi);
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error('YouTube 플레이어를 불러오지 못했습니다.'));
    };
    document.head.append(script);
  });
  return loading;
}
