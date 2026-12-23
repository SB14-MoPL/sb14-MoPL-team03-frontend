import type {Playback} from '@/apis/types';

/** 플레이어가 이만큼 넘게 어긋나면 방의 위치로 맞춘다. */
export const DRIFT_LIMIT_MS = 3_000;

/** 서버 시각 기준의 현재 위치. 재생 중일 때만 흐르고 영상 길이를 넘지 않는다. 길이가 0이면 모르는 것으로 보고 제한하지 않는다. */
export function getPositionMs({state, positionMs, changedAt}: Playback, durationMs: number, serverNow: number) {
  const elapsed = state === 'PLAYING' ? Math.max(0, serverNow - Date.parse(changedAt)) : 0;
  return Math.min(positionMs + elapsed, durationMs || Infinity);
}

/** 영상 끝까지 왔는지. 길이를 모르면(0) 플레이어가 끝났다고 알릴 때까지 끝나지 않은 것으로 본다. */
export const isAtEnd = (positionMs: number, durationMs: number) => durationMs > 0 && positionMs >= durationMs;

export const isDrifted = (actualMs: number, expectedMs: number, limitMs = DRIFT_LIMIT_MS) =>
  Math.abs(actualMs - expectedMs) > limitMs;
