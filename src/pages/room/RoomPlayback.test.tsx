import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import type {PlaybackCommand} from '@/apis/types';
import type {YouTubeApi, YouTubePlayer} from '@/components/youtubeApi';
import {db} from '@/mocks/db';
import {channels} from '@/mocks/realtime/channels';
import type {MockConnection} from '@/mocks/realtime/stompServer';
import {addMember, changeQueue, controlPlayback, toQueueItem} from '@/mocks/roomActions';
import {createMember, createRoom, findWatching, loadRooms, type MockRoom, saveRooms, toRoomState} from '@/mocks/rooms';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

type Options = ConstructorParameters<YouTubeApi['Player']>[1];

/** 화면이 만든 플레이어. 만든 순서대로 쌓인다. */
let players: {
  videoId: string;
  seconds: number;
  state: number;
  player: YouTubePlayer;
  events: NonNullable<Options['events']>;
}[] = [];
const lastPlayer = () => players.at(-1)!;
/** 브라우저가 자동 재생을 막는 방식. silent는 막고도 알려 주지 않는다. */
let autoplay: 'allowed' | 'blocked' | 'silent' = 'allowed';

beforeEach(() => {
  players = [];
  autoplay = 'allowed';
  window.YT = {
    Player: class {
      constructor(_element: HTMLElement, {videoId, events = {}}: Options) {
        const entry = {
          videoId,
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
            destroy: vi.fn(),
          },
        };
        players.push(entry);
        queueMicrotask(() => events.onReady?.({target: entry.player}));
        return entry.player;
      }
    } as unknown as YouTubeApi['Player'],
  };
});
afterEach(() => {
  delete window.YT;
  vi.restoreAllMocks();
});

const findUser = (name: string) => db.users.find(user => user.name === name)!;
const queue = () => within(screen.getByRole('region', {name: '재생 목록'}));
const queueTitles = () =>
  queue()
    .queryAllByRole('listitem')
    .map(item => item.querySelector('p')!.textContent);

/** 민지가 방장인 방. 다른 창의 방장이 조작하는 것처럼 명령을 보낸다. */
function createMinjiRoom() {
  const mockRoom = createRoom(db.contents[0]!, '민지 방', createMember(findUser('민지'), 'HOST', 'minji'));
  saveRooms([...loadRooms(), mockRoom]);
  const {id} = mockRoom.room;
  const find = (): MockRoom => loadRooms().find(({room}) => room.id === id)!;
  changeQueue(id, () => db.playlists[0]!.items.map(({video}) => toQueueItem(video)));
  return {
    id,
    find,
    send: (command: Pick<Parameters<typeof controlPlayback>[2], 'action' | 'itemId' | 'positionMs'>) =>
      act(() => {
        const error = controlPlayback(id, 'minji', {commandId: 'c', expectedVersion: find().version, ...command});
        expect(error).toBeUndefined();
      }),
  };
}

async function open(button: string) {
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  if (button === '만들기') await user.click(await screen.findByRole('button', {name: '시청룸 만들기'}));
  const target = await screen.findByRole('button', {name: button});
  await waitFor(() => expect(target).toBeEnabled());
  await user.click(target);
  await screen.findByRole('region', {name: '재생 목록'});
  return user;
}

test('방장이 플레이리스트를 불러오면 첫 영상을 멈춘 채 준비하고, 다시 불러오면 덮어쓴다', async () => {
  signInAs('jisu@example.com');
  const user = await open('만들기');
  expect(screen.getByText('아직 재생할 영상이 없습니다')).toBeInTheDocument();

  const load = async (keyword: string, name: RegExp) => {
    await user.click(screen.getByRole('button', {name: '플레이리스트 불러오기'}));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText('제목이나 작성자 검색'), keyword);
    await user.click(await dialog.findByRole('button', {name}));
    await user.click(dialog.getByRole('button', {name: '불러오기'}));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  };
  await load('예고편', /등대 예고편 모음/);
  await waitFor(() => expect(queueTitles()).toHaveLength(7));
  await waitFor(() => expect(lastPlayer().player.pauseVideo).toHaveBeenCalled());
  expect(lastPlayer().videoId).toBe('aqz-KE-bpKQ');
  expect(lastPlayer().player.playVideo).not.toHaveBeenCalled();

  await load('OST', /OST와 해석/);
  await waitFor(() => expect(queueTitles()).toEqual(['메인 테마', '결말 해석']));
});

test('방장이 링크로 추가하고, 재생하고, 멈추고, 옮기고, 다음 영상을 고른다', async () => {
  signInAs('jisu@example.com');
  const user = await open('만들기');
  const link = screen.getByLabelText('추가할 유튜브 링크');
  await user.type(link, 'https://youtu.be/dQ1mopl0001{Enter}');
  expect(await queue().findByText('등대 메이킹 필름')).toBeInTheDocument();
  await waitFor(() => expect(link).toHaveValue(''));
  await user.type(link, 'https://youtu.be/dQ1mopl0001{Enter}');
  expect(await screen.findByText('이미 재생 목록에 있는 영상입니다.')).toBeInTheDocument();
  await user.clear(link);
  await user.type(link, 'https://youtu.be/dQ1mopl0002{Enter}');
  expect(await queue().findByText('배우 인터뷰 전체 영상')).toBeInTheDocument();

  const playback = () => findWatching(findUser('지수').id)!.room.playback;
  await user.click(screen.getByRole('button', {name: '재생'}));
  const pause = await screen.findByRole('button', {name: '일시정지'});
  expect(lastPlayer().player.playVideo).toHaveBeenCalled();
  await waitFor(() => expect(pause).toBeEnabled());
  await user.click(pause);
  await screen.findByRole('button', {name: '재생'});

  const slider = screen.getByRole('slider', {name: '재생 위치'});
  fireEvent.change(slider, {target: {value: 60_000}});
  expect(playback().positionMs).toBeLessThan(60_000);
  fireEvent.pointerUp(slider);
  await waitFor(() => expect(playback()).toMatchObject({state: 'PAUSED', positionMs: 60_000}));
  await waitFor(() => expect(lastPlayer().player.seekTo).toHaveBeenLastCalledWith(60, true));
  await user.click(screen.getByRole('button', {name: '10초 앞으로'}));
  await waitFor(() => expect(playback().positionMs).toBe(70_000));

  await waitFor(() => expect(screen.getByRole('button', {name: '다음 영상'})).toBeEnabled());
  await user.click(screen.getByRole('button', {name: '다음 영상'}));
  await waitFor(() => expect(lastPlayer().videoId).toBe('dQ1mopl0002'));
  expect(playback()).toMatchObject({state: 'PAUSED', positionMs: 0});

  await user.click(screen.getByRole('button', {name: '등대 메이킹 필름 빼기'}));
  await waitFor(() => expect(queueTitles()).toEqual(['배우 인터뷰 전체 영상']));
});

test('영상이 끝나면 방장의 화면이 알려 끝난 상태로 바꾸고, 처음부터 다시 재생할 수 있다', async () => {
  signInAs('jisu@example.com');
  const user = await open('만들기');
  await user.type(screen.getByLabelText('추가할 유튜브 링크'), 'https://youtu.be/dQ1mopl0001{Enter}');
  await user.click(await screen.findByRole('button', {name: '재생'}));
  await screen.findByRole('button', {name: '일시정지'});
  act(() => lastPlayer().events.onStateChange?.({target: lastPlayer().player, data: 0}));
  expect(await screen.findByText('영상이 끝났습니다')).toBeInTheDocument();

  await user.click(await screen.findByRole('button', {name: '처음부터 재생'}));
  await screen.findByRole('button', {name: '일시정지'});
  expect(findWatching(findUser('지수').id)!.room.playback.positionMs).toBe(0);
});

test('중간에 들어온 참여자는 현재 위치부터 보고, 방장의 조작을 따라가며, 직접 조작할 수 없다', async () => {
  const room = createMinjiRoom();
  room.send({action: 'SEEK', positionMs: 50_000});
  room.send({action: 'PLAY'});
  signInAs('jisu@example.com');
  await open('민지 방 입장');

  await waitFor(() => expect(lastPlayer().player.playVideo).toHaveBeenCalled());
  expect(lastPlayer().seconds).toBeGreaterThanOrEqual(50);
  expect(lastPlayer().seconds).toBeLessThan(55);
  expect(screen.getByText('재생은 방장이 조작합니다.')).toBeInTheDocument();
  expect(screen.getByRole('slider')).toBeDisabled();
  for (const name of ['일시정지', '플레이리스트 불러오기', '영상 추가', /선택$/, /빼기$/]) {
    expect(screen.queryByRole('button', {name})).not.toBeInTheDocument();
  }

  room.send({action: 'SEEK', positionMs: 100_000});
  await waitFor(() => expect(lastPlayer().seconds).toBeGreaterThanOrEqual(100));
  room.send({action: 'PAUSE'});
  await waitFor(() => expect(lastPlayer().player.pauseVideo).toHaveBeenCalled());
  room.send({action: 'NEXT'});
  await waitFor(() => expect(lastPlayer().videoId).toBe('eRsGyueVLvQ'));

  act(() => lastPlayer().events.onError?.({data: 150}));
  expect(await screen.findByText(/외부 재생이 막혀 있습니다/)).toBeInTheDocument();
  expect(screen.getByText(/방장이 다른 영상을 고를 때까지/)).toBeInTheDocument();
});

test('영상이 아니라 플레이어에서 난 오류면 다시 시도해 이어 볼 수 있다', async () => {
  createMinjiRoom();
  signInAs('jisu@example.com');
  const user = await open('민지 방 입장');
  await waitFor(() => expect(lastPlayer().player.pauseVideo).toHaveBeenCalled());
  const failed = lastPlayer();

  act(() => failed.events.onError?.({data: 5}));
  expect(await screen.findByText(/플레이어에 문제가 생겨/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '다시 시도'}));

  await waitFor(() => expect(lastPlayer()).not.toBe(failed));
  expect(lastPlayer().videoId).toBe(failed.videoId);
  expect(screen.queryByText(/플레이어에 문제가 생겨/)).not.toBeInTheDocument();
});

test('이벤트를 놓쳐 버전이 비면 방 상태를 다시 조회한다', async () => {
  const room = createMinjiRoom();
  signInAs('jisu@example.com');
  await open('민지 방 입장');
  await waitFor(() => expect(lastPlayer().player.pauseVideo).toHaveBeenCalled());
  let count = 0;
  server.events.on('request:start', ({request}) => {
    if (request.method === 'GET' && request.url.endsWith(room.id)) count += 1;
  });

  // 이벤트를 보내지 않고 버전만 올려 하나를 놓친 상황을 만든다.
  saveRooms(loadRooms().map(mockRoom => (mockRoom.room.id === room.id ? {...mockRoom, version: 40} : mockRoom)));
  act(() => void addMember(room.id, createMember(findUser('하린'), 'VIEWER', null)));
  expect(await screen.findByText('참여자 3명')).toBeInTheDocument();
  expect(count).toBe(1);
});

test('방이 바뀐 사이 보낸 명령은 거절된 이유를 알리고 최신 상태로 맞춘다', async () => {
  signInAs('jisu@example.com');
  const user = await open('만들기');
  await user.type(screen.getByLabelText('추가할 유튜브 링크'), 'https://youtu.be/dQ1mopl0001{Enter}');
  const play = await screen.findByRole('button', {name: '재생'});
  const {id} = findWatching(findUser('지수').id)!.room.room;
  saveRooms(loadRooms().map(mockRoom => (mockRoom.room.id === id ? {...mockRoom, version: 40} : mockRoom)));
  await user.click(play);
  expect(await screen.findByText(/그사이 방 상태가 바뀌었습니다/)).toBeInTheDocument();
  await waitFor(() => expect(play).toBeEnabled());
  await waitFor(async () => {
    await user.click(screen.getByRole('button', {name: '재생'}));
    expect(await screen.findByRole('button', {name: '일시정지'})).toBeInTheDocument();
  });
});

test('플레이리스트를 불러오지 못하면 오류와 다시 시도를 보여준다', async () => {
  server.use(
    http.get('/api/contents/:contentId/playlists', () =>
      HttpResponse.json({exceptionName: 'MoplException', message: '잘못된 요청입니다.', details: {}}, {status: 400}),
    ),
  );
  signInAs('jisu@example.com');
  const user = await open('만들기');
  await user.click(screen.getByRole('button', {name: '플레이리스트 불러오기'}));
  expect(await screen.findByText('잘못된 요청입니다.')).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '다시 시도'})).toBeInTheDocument();
});

const wait = (ms: number) => act(() => new Promise(resolve => setTimeout(resolve, ms)));

/** 방장이 보낸 재생 명령을 가로챈다. handle이 true를 돌려주면 서버까지 가지 않는다. */
function interceptCommands(handle: (command: PlaybackCommand, connection: MockConnection) => boolean) {
  const channel = channels.find(
    ({kind, ...rest}) => kind === 'publish' && 'pattern' in rest && /playback$/.test(rest.pattern),
  )!;
  if (channel.kind !== 'publish') throw new Error('재생 채널이 없습니다.');
  const original = channel.handle;
  vi.spyOn(channel, 'handle').mockImplementation(request => {
    if (!handle(request.body as PlaybackCommand, request.connection)) original(request);
  });
}

async function openWithVideo() {
  signInAs('jisu@example.com');
  const user = await open('만들기');
  await user.type(screen.getByLabelText('추가할 유튜브 링크'), 'https://youtu.be/dQ1mopl0001{Enter}');
  const play = await screen.findByRole('button', {name: '재생'});
  return {user, play, roomId: findWatching(findUser('지수').id)!.room.room.id};
}

test('재생 명령의 응답이 없으면 다시 조회해 조작을 풀고, 앞 명령의 늦은 오류는 무시한다', async () => {
  const {user, play, roomId} = await openWithVideo();
  const commands: PlaybackCommand[] = [];
  let connection!: MockConnection;
  interceptCommands((command, from) => {
    commands.push(command);
    connection = from;
    return true;
  });
  await user.click(play);
  expect(play).toBeDisabled();
  await waitFor(() => expect(commands).toHaveLength(1));

  // 참여자만 바뀌어 버전이 오른 것은 응답이 아니다.
  act(() => void addMember(roomId, createMember(findUser('하린'), 'VIEWER', null)));
  expect(await screen.findByText('참여자 2명')).toBeInTheDocument();
  expect(play).toBeDisabled();

  await waitFor(() => expect(play).toBeEnabled(), {timeout: 7000});
  await user.click(play);
  await waitFor(() => expect(commands).toHaveLength(2));
  expect(commands[1]!.expectedVersion).toBe(commands[0]!.expectedVersion + 1);
  act(() => {
    connection.send('/user/queue/room-control', {
      commandId: commands[0]!.commandId,
      code: 'STALE_VERSION',
      message: '늦게 온 오류',
      version: 1,
    });
  });
  await wait(100);
  expect(play).toBeDisabled();
  expect(screen.queryByText('늦게 온 오류')).not.toBeInTheDocument();

  act(() => void controlPlayback(roomId, connection.connectionId, commands[1]!));
  expect(await screen.findByRole('button', {name: '일시정지'})).toBeEnabled();
}, 15_000);

test.each(['blocked', 'silent'] as const)(
  '자동 재생이 막히면(%s) 이 기기에서만 방의 현재 위치부터 재생할 수 있다',
  async kind => {
    autoplay = kind;
    const room = createMinjiRoom();
    room.send({action: 'SEEK', positionMs: 50_000});
    room.send({action: 'PLAY'});
    signInAs('jisu@example.com');
    const user = await open('민지 방 입장');

    const start = await screen.findByRole('button', {name: '이 기기에서 재생'}, {timeout: 5000});
    const {version} = room.find();
    const {player, events} = lastPlayer();
    lastPlayer().seconds = 0;
    autoplay = 'allowed';
    vi.mocked(player.playVideo).mockClear();
    await user.click(start);
    expect(player.playVideo).toHaveBeenCalledOnce();
    expect(lastPlayer().seconds).toBeGreaterThanOrEqual(50);
    act(() => events.onStateChange?.({target: player, data: 1}));
    expect(screen.queryByRole('button', {name: '이 기기에서 재생'})).not.toBeInTheDocument();
    expect(room.find().version).toBe(version);
  },
  10_000,
);

const seekToEnd = () => {
  const slider = screen.getByRole('slider', {name: '재생 위치'});
  fireEvent.change(slider, {target: {value: 1000}}); // 같은 값이면 change가 나지 않는다
  fireEvent.change(slider, {target: {value: slider.getAttribute('max')}});
  fireEvent.pointerUp(slider);
};

test('영상이 끝난 순간 방이 바뀌어 거절되면 새 버전으로 한 번 더 알린다', async () => {
  const {user, play, roomId} = await openWithVideo();
  const versions: number[] = [];
  interceptCommands(({action, expectedVersion}) => {
    if (action !== 'ENDED') return false;
    versions.push(expectedVersion);
    // 끝났다고 알리는 순간 다른 회원이 들어와 버전이 오른다. 서버는 오래된 버전으로 거절한다.
    if (versions.length === 1) addMember(roomId, createMember(findUser('하린'), 'VIEWER', null));
    return false;
  });
  await user.click(play);
  await screen.findByRole('button', {name: '일시정지'});
  seekToEnd();

  expect(await screen.findByText('영상이 끝났습니다', undefined, {timeout: 3000})).toBeInTheDocument();
  expect(versions).toEqual([versions[0], versions[0]! + 1]);
  expect(screen.queryByText(/그사이 방 상태가 바뀌었습니다/)).not.toBeInTheDocument();
});

test('다시 보낸 것도 오래된 버전으로 거절되면 더 보내지 않는다', async () => {
  const {user, play} = await openWithVideo();
  let endedCount = 0;
  interceptCommands(({action, commandId}, connection) => {
    if (action !== 'ENDED') return false;
    endedCount += 1;
    connection.send('/user/queue/room-control', {commandId, code: 'STALE_VERSION', message: '또 거절', version: 1});
    return true;
  });
  await user.click(play);
  await screen.findByRole('button', {name: '일시정지'});
  seekToEnd();

  expect(await screen.findByText('또 거절', undefined, {timeout: 3000})).toBeInTheDocument();
  await wait(1700);
  expect(endedCount).toBe(2);
}, 10_000);

test('거절된 사이 방장이 다른 곳으로 옮겼으면 다시 알리지 않는다', async () => {
  const {user, play, roomId} = await openWithVideo();
  let endedCount = 0;
  interceptCommands((command, connection) => {
    if (command.action !== 'ENDED') return false;
    endedCount += 1;
    const {version} = loadRooms().find(({room}) => room.id === roomId)!;
    const seek = {commandId: 'seek', expectedVersion: version, action: 'SEEK', positionMs: 0} as const;
    controlPlayback(roomId, connection.connectionId, seek);
    return false;
  });
  await user.click(play);
  await screen.findByRole('button', {name: '일시정지'});
  seekToEnd();

  await waitFor(() => expect(endedCount).toBe(1), {timeout: 2000});
  await wait(1700);
  expect(endedCount).toBe(1);
  expect(screen.getByRole('button', {name: '일시정지'})).toBeEnabled();
}, 10_000);

test('영상이 끝난 것을 알린 명령이 거절돼도 되풀이하지 않고, 다시 옮기면 다음 끝에서 알린다', async () => {
  const {user, play} = await openWithVideo();
  let endedCount = 0;
  interceptCommands(({action, commandId}, connection) => {
    if (action !== 'ENDED') return false;
    endedCount += 1;
    connection.send('/user/queue/room-control', {commandId, code: 'INVALID_PAYLOAD', message: '거절', version: 1});
    return true;
  });
  await user.click(play);
  await screen.findByRole('button', {name: '일시정지'});

  seekToEnd();
  await waitFor(() => expect(endedCount).toBe(1), {timeout: 2000});
  await wait(1700);
  expect(endedCount).toBe(1);

  seekToEnd();
  await waitFor(() => expect(endedCount).toBe(2), {timeout: 2000});
}, 10_000);

test('같은 버전의 HTTP 응답이 이벤트보다 늦게 와도 재생 위치가 뒤로 가지 않는다', async () => {
  const {user, play, roomId} = await openWithVideo();
  await user.click(play);
  await screen.findByRole('button', {name: '일시정지'});
  let isAnswered = false;
  server.use(
    http.post('/api/rooms/:roomId/queue/items', async () => {
      const video = db.playlists[0]!.items[1]!.video;
      const body = toRoomState(changeQueue(roomId, items => [...items, toQueueItem(video)]));
      await new Promise(resolve => setTimeout(resolve, 2500));
      isAnswered = true;
      return HttpResponse.json(body, {status: 201});
    }),
  );
  await user.type(screen.getByLabelText('추가할 유튜브 링크'), 'https://youtu.be/dQ1mopl0002{Enter}');
  await waitFor(() => expect(queueTitles()).toHaveLength(2));
  const position = () => Number(screen.getByRole<HTMLInputElement>('slider').value);
  await waitFor(() => expect(isAnswered).toBe(true), {timeout: 4000});
  await wait(600);
  expect(position()).toBeGreaterThanOrEqual(2000);
}, 10_000);

test('길이가 0초인 영상은 재생하자마자 끝났다고 알리지 않고, 플레이어가 끝났을 때 알린다', async () => {
  const {user, play, roomId} = await openWithVideo();
  act(
    () => void changeQueue(roomId, items => items.map(item => ({...item, video: {...item.video, durationSeconds: 0}}))),
  );
  await user.click(play);
  await screen.findByRole('button', {name: '일시정지'});
  await wait(1200);
  expect(screen.getByRole('button', {name: '일시정지'})).toBeInTheDocument();
  const {player, events} = lastPlayer();
  expect(player.playVideo).toHaveBeenCalled();
  act(() => events.onStateChange?.({target: player, data: 0}));
  expect(await screen.findByText('영상이 끝났습니다')).toBeInTheDocument();
});
