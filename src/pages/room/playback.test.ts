import {expect, test} from 'vitest';
import type {Playback} from '@/apis/types';
import {getPositionMs, isDrifted} from './playback';

const CHANGED_AT = Date.UTC(2026, 11, 23);
const playback = (state: Playback['state'], positionMs = 42_000): Playback => ({
  itemId: 'item',
  state,
  positionMs,
  changedAt: new Date(CHANGED_AT).toISOString(),
  serverTime: new Date(CHANGED_AT).toISOString(),
});

test('재생 중이면 마지막 위치에 흐른 시간을 더한다', () => {
  expect(getPositionMs(playback('PLAYING'), 100_000, CHANGED_AT)).toBe(42_000);
  expect(getPositionMs(playback('PLAYING'), 100_000, CHANGED_AT + 5_500)).toBe(47_500);
});

test('영상 길이를 넘지 않고, 시계가 조금 늦어도 앞으로 돌아가지 않는다', () => {
  expect(getPositionMs(playback('PLAYING'), 45_000, CHANGED_AT + 60_000)).toBe(45_000);
  expect(getPositionMs(playback('PLAYING'), 100_000, CHANGED_AT - 200)).toBe(42_000);
});

test.each(['PAUSED', 'WAITING', 'ENDED'] as const)('%s이면 시간이 흘러도 위치가 그대로다', state => {
  expect(getPositionMs(playback(state), 100_000, CHANGED_AT + 60_000)).toBe(42_000);
});

test('3초를 넘게 어긋났을 때만 맞춘다', () => {
  expect(isDrifted(10_000, 13_000)).toBe(false);
  expect(isDrifted(10_000, 13_001)).toBe(true);
  expect(isDrifted(13_001, 10_000)).toBe(true);
});
