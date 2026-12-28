import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {PlayerWatcher} from './playerWatcher';

const [UNSTARTED, PLAYING, PAUSED, BUFFERING] = [-1, 1, 2, 3];

let now = 0;
let state = UNSTARTED;
let seconds = 0;
let pauseVideo = vi.fn();
let watcher: PlayerWatcher;

beforeEach(() => {
  now = 1_000_000;
  state = UNSTARTED;
  seconds = 0;
  pauseVideo = vi.fn();
  // 실제 플레이어처럼 시켜도 바로 바뀌지 않는다. 바뀐 결과는 테스트가 change로 넣는다.
  watcher = new PlayerWatcher({
    playVideo: () => {},
    pauseVideo,
    seekTo: () => {},
    getCurrentTime: () => seconds,
    getPlayerState: () => state,
    setPlaybackRate: () => {},
    destroy: () => {},
  });
});
afterEach(() => void vi.restoreAllMocks());

function change(next: number, to = seconds) {
  state = next;
  seconds = to;
  watcher.notify(now);
}
/** 0.1초마다 살피며 시간을 보낸다. 재생 중이면 위치도 흐른다. */
function pass(ms: number) {
  for (let i = 0; i < ms / 100; i++) {
    now += 100;
    if (state === PLAYING) seconds += 0.1;
    watcher.observe(now);
  }
}
/** 방이 재생 중이고 플레이어도 따라 재생하는 상태 */
function startPlaying() {
  watcher.follow(true, undefined, now);
  change(BUFFERING);
  pass(500);
  change(PLAYING);
  pass(1000);
  expect(watcher.isLeading).toBe(false);
}

test('시킨 대로 재생하고 멈추는 동안의 상태 변경은 조작이 아니다', () => {
  startPlaying();
  watcher.follow(false, undefined, now);
  pass(200);
  change(PAUSED);
  pass(1000);
  expect(watcher.isLeading).toBe(false);
});

test('재생 중에 멈추거나 멈춘 중에 재생하면 조작이다', () => {
  startPlaying();
  change(PAUSED);
  expect(watcher.isSettling).toBe(true);
  pass(200);
  expect(watcher.isLeading).toBe(false);
  pass(200);
  expect(watcher.isLeading).toBe(true);
  expect(watcher.hasSeeked).toBe(false);

  watcher.release();
  watcher.follow(false, undefined, now);
  change(PLAYING);
  pass(400);
  expect(watcher.isLeading).toBe(true);
});

test('아직 시작하지 않은 영상에서 재생을 누르면 조작이다', () => {
  watcher.follow(false, undefined, now);
  pass(500);
  change(BUFFERING);
  change(PLAYING);
  pass(400);
  expect(watcher.isLeading).toBe(true);
});

test('불러오느라 오래 멈췄다가 이어지거나 순간 멈춘 것은 조작이 아니다', () => {
  startPlaying();
  change(BUFFERING);
  pass(8000);
  change(PLAYING);
  pass(1000);
  change(PAUSED);
  pass(100);
  change(BUFFERING);
  pass(500);
  change(PLAYING);
  pass(1000);
  expect(watcher.isLeading).toBe(false);
});

test.each([
  ['재생 중 앞으로', PLAYING, 60],
  ['재생 중 5초 뒤로', PLAYING, 15],
  ['멈춘 중 앞으로', PAUSED, 60],
])('%s 옮기면 상태가 같아도 조작이다', (_name, at, to) => {
  seconds = 20;
  watcher.follow(at === PLAYING, undefined, now);
  change(at);
  pass(1000);
  expect(watcher.isLeading).toBe(false);
  seconds = to;
  pass(100);
  expect(watcher.isLeading).toBe(true);
  expect(watcher.hasSeeked).toBe(true);
  expect(watcher.isSettling).toBe(true);
  pass(300);
  expect(watcher.isSettling).toBe(false);
});

test('화면이 옮긴 위치는 늦게 반영되거나 키프레임으로 조금 어긋나도 조작이 아니고, 그 뒤에 옮긴 것만 조작이다', () => {
  startPlaying();
  watcher.follow(true, 50_000, now);
  change(BUFFERING);
  pass(4000);
  change(PLAYING, 47);
  pass(1000);
  expect(watcher.isLeading).toBe(false);
  seconds = 90;
  pass(100);
  expect(watcher.hasSeeked).toBe(true);
});

test('1.5초보다 적게 옮긴 것은 알아내지 못한다', () => {
  startPlaying();
  seconds += 1.2;
  pass(1000);
  expect(watcher.isLeading).toBe(false);
});

test('자동 재생이 막혀 시작하지 못한 것은 조작이 아니다', () => {
  watcher.follow(true, 50_000, now);
  change(BUFFERING);
  pass(300);
  change(PAUSED);
  pass(5000);
  expect(watcher.isLeading).toBe(false);
});

test('위치를 옮기느라 멈추라는 말보다 늦게 시작된 재생은 다시 멈춘다', () => {
  watcher.follow(false, 50_000, now);
  change(PLAYING, 50);
  pass(400);
  expect(watcher.isLeading).toBe(false);
  expect(pauseVideo).toHaveBeenCalledTimes(2);
});

test('가려진 화면에서 브라우저가 멈춘 것은 조작이 아니다', () => {
  startPlaying();
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  change(PAUSED);
  pass(1000);
  expect(watcher.isLeading).toBe(false);
});
