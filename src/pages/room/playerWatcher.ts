import type {YouTubePlayer} from '@/components/youtubeApi';

// https://developers.google.com/youtube/iframe_api_reference#Playback_status
const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;
const BUFFERING = 3;

/** 타임바를 누르면 멈춤, 불러오는 중, 재생이 잇달아 온다. 이만큼 잠잠해진 뒤의 상태로 판단한다. */
const SETTLE_MS = 300;
/** 플레이어가 알려 주는 위치는 최대 1초쯤 늦는다. 이보다 크게 건너뛰어야 옮긴 것으로 본다. */
const JUMP_LIMIT_MS = 1_500;
/** 화면이 옮긴 위치는 가까운 키프레임으로 갈 수 있어 이만큼 어긋나도 화면이 옮긴 것으로 본다. */
const OWN_SEEK_RANGE_MS = 5_000;
/** 멈추라고 한 뒤 이만큼은 늦게 시작된 재생을 화면이 일으킨 것으로 본다. */
const PAUSE_TIMEOUT_MS = 3_000;

/**
 * 방장이 영상 안에서 직접 한 재생, 일시정지, 위치 이동을 가려낸다.
 *
 * YouTube는 누가 바꿨는지 알려 주지 않는다. 그래서 화면이 플레이어에 시킨 것(follow)을 기억해 두고, 시킨 대로 된 뒤에
 * 달라진 것만 방장의 조작으로 본다. 불러오는 중이거나 재생이 밀린 것은 위치가 이어지므로 조작으로 보지 않는다.
 *
 * 조작을 찾으면 isLeading이 된다. 그동안 화면은 플레이어를 건드리지 않고, 방의 상태를 플레이어에 맞추는 명령을 보낸다.
 */
export class PlayerWatcher {
  /** 방장이 직접 조작해 플레이어가 방보다 앞서 있는지 */
  isLeading = false;
  /** 방장이 위치를 옮겼고 아직 방에 보내지 않았는지 */
  hasSeeked = false;

  readonly #player: YouTubePlayer;
  #wantsPlay = false;
  /** 시킨 대로 재생하거나 멈춘 적이 있는지. 그전의 상태 변경은 조작이 아니다. */
  #isReached = false;
  #orderedAt = 0;
  #ownSeek?: {positionMs: number; at: number};
  /** 마지막으로 위치가 바뀐 때 */
  #sample?: {positionMs: number; at: number};
  /** 상태가 바뀌었지만 아직 판단하지 않은 시각 */
  #touchedAt?: number;

  constructor(player: YouTubePlayer) {
    this.#player = player;
  }

  get positionMs() {
    return this.#player.getCurrentTime() * 1000;
  }

  get isPlaying() {
    return this.#player.getPlayerState() === PLAYING;
  }

  get isPaused() {
    return this.#player.getPlayerState() === PAUSED;
  }

  get isEnded() {
    return this.#player.getPlayerState() === ENDED;
  }

  get isBuffering() {
    return this.#player.getPlayerState() === BUFFERING;
  }

  /** 상태가 방금 바뀌어 아직 판단할 수 없는지 */
  get isSettling() {
    return this.#touchedAt !== undefined;
  }

  /** 방의 상태대로 플레이어를 움직인다. seekMs를 넘기면 위치도 옮긴다. */
  follow(wantsPlay: boolean, seekMs?: number, now = Date.now()) {
    if (seekMs !== undefined) {
      this.#ownSeek = {positionMs: seekMs, at: now};
      this.#player.seekTo(seekMs / 1000, true);
    }
    if (wantsPlay) this.#player.playVideo();
    else this.#player.pauseVideo();

    const isChanged = this.#wantsPlay !== wantsPlay;
    this.#wantsPlay = wantsPlay;
    // 시작하지 않은 영상은 멈추라고 해도 상태가 바뀌지 않는다. 위치를 옮기면 잠깐 재생됐다가 멈춘다.
    const isIdle = !this.isPlaying && !this.isPaused && !this.isBuffering;
    const isOpposite = wantsPlay ? this.isPaused : this.isPlaying;
    if (this.#isAsOrdered() || (!wantsPlay && isIdle && seekMs === undefined)) this.#isReached = true;
    else if (isChanged || isOpposite || (!wantsPlay && seekMs !== undefined)) {
      this.#isReached = false;
      this.#orderedAt = now;
    }
  }

  /** 플레이어의 상태가 바뀔 때마다 부른다. */
  notify(now = Date.now()) {
    if (this.#isAsOrdered()) this.#isReached = true;
    this.#touchedAt = now;
  }

  /** 짧은 간격으로 불러 조작이 있었는지 살핀다. */
  observe(now = Date.now()) {
    if (this.#isAsOrdered()) this.#isReached = true;
    const hasJumped = this.#checkJump(now);
    // 가려진 화면에서는 영상을 누를 수 없다. 이때 바뀐 것은 브라우저가 멈춘 것이다.
    const canOperate = !document.hidden;
    if (hasJumped && canOperate) {
      this.isLeading = true;
      this.hasSeeked = true;
      this.#touchedAt = now;
    }
    if (this.#touchedAt === undefined || now - this.#touchedAt < SETTLE_MS) return;
    this.#touchedAt = undefined;
    const isOpposite = this.#wantsPlay ? this.isPaused : this.isPlaying;
    if (this.isLeading || !isOpposite || !canOperate) return;
    if (this.#isReached) this.isLeading = true;
    // 재생을 시켰는데 시작하지 않은 것은 자동 재생이 막힌 것일 수 있어 조작으로 보지 않는다.
    else if (this.#wantsPlay) return;
    else if (now - this.#orderedAt < PAUSE_TIMEOUT_MS) this.#player.pauseVideo();
    else this.isLeading = true;
  }

  /** 방이 플레이어와 같아졌거나 명령이 거절됐다. 다시 방의 상태를 따른다. */
  release() {
    this.isLeading = false;
    this.hasSeeked = false;
    this.#touchedAt = undefined;
  }

  #isAsOrdered() {
    return this.#wantsPlay ? this.isPlaying : this.isPaused;
  }

  /** 위치가 이어지지 않고 건너뛰었는지. 화면이 옮긴 것이면 false다. */
  #checkJump(now: number) {
    const {positionMs, isPlaying} = this;
    const previous = this.#sample;
    if (!previous || previous.positionMs !== positionMs || !isPlaying) this.#sample = {positionMs, at: now};

    const elapsed = previous && isPlaying ? now - previous.at : 0;
    const isJump =
      !!previous &&
      (positionMs < previous.positionMs - JUMP_LIMIT_MS || positionMs > previous.positionMs + elapsed + JUMP_LIMIT_MS);
    const own = this.#ownSeek;
    if (!own) return isJump;

    const isNearOwn = (rangeMs: number) =>
      positionMs >= own.positionMs - rangeMs && positionMs <= own.positionMs + (now - own.at) + rangeMs;
    if (!isJump && !isNearOwn(JUMP_LIMIT_MS)) return false; // 아직 옮겨지지 않았다.
    this.#ownSeek = undefined;
    return isJump && !isNearOwn(OWN_SEEK_RANGE_MS);
  }
}
