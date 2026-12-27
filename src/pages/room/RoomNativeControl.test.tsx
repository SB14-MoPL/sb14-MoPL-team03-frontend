import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import type {PlaybackCommand} from '@/apis/types';
import {db} from '@/mocks/db';
import type {MockConnection} from '@/mocks/realtime/stompServer';
import {addMember, changeQueue, controlPlayback, toQueueItem} from '@/mocks/roomActions';
import {createMember, createRoom, findWatching, loadRooms, saveRooms} from '@/mocks/rooms';
import {signInAs} from '@/test/renderApp';
import {findUser, interceptCommands, openRoom, openWithVideo} from '@/test/room';
import {changeState, installYouTube, lastPlayer, uninstallYouTube} from '@/test/youtube';

const [ENDED, PLAYING, PAUSED, BUFFERING] = [0, 1, 2, 3];

beforeEach(installYouTube);
afterEach(() => {
  uninstallYouTube();
  vi.restoreAllMocks();
});

const wait = (ms: number) => act(() => new Promise(resolve => setTimeout(resolve, ms)));
const playback = () => findWatching(findUser('지수').id)!.room.playback;

/** 보낸 명령을 적어 둔다. hold가 true를 돌려준 명령은 서버까지 가지 않는다. */
function recordCommands(hold: (command: PlaybackCommand, connection: MockConnection) => boolean = () => false) {
  const commands: PlaybackCommand[] = [];
  interceptCommands((command, connection) => {
    commands.push(command);
    return hold(command, connection);
  });
  return {commands, actions: () => commands.map(({action}) => action)};
}

/** 방장이 버튼으로 재생을 시작한 방 */
async function openPlaying() {
  const opened = await openWithVideo();
  await opened.user.click(opened.play);
  const pause = await screen.findByRole('button', {name: '일시정지'});
  await waitFor(() => expect(pause).toBeEnabled());
  changeState(PLAYING);
  await wait(500);
  return opened;
}

test('방장이 영상 안에서 재생하고 멈추고 옮기면 방에 반영된다', async () => {
  await openWithVideo();
  expect(lastPlayer().playerVars).toMatchObject({controls: 1, disablekb: 0});
  const {commands, actions} = recordCommands();

  changeState(PLAYING);
  expect(await screen.findByRole('button', {name: '일시정지'})).toBeInTheDocument();
  await wait(500);
  changeState(PAUSED, 1);
  expect(await screen.findByRole('button', {name: '재생'})).toBeInTheDocument();
  await wait(500);
  expect(actions()).toEqual(['PLAY', 'PAUSE']);

  // 멈춘 채 타임바를 옮기면 멈춘 상태로 위치만 바뀐다
  lastPlayer().seconds = 60;
  await waitFor(() => expect(playback()).toMatchObject({state: 'PAUSED', positionMs: 60_000}));
  await wait(500);
  changeState(PLAYING);
  await waitFor(() => expect(playback().state).toBe('PLAYING'));
  await wait(500);
  expect(actions()).toEqual(['PLAY', 'PAUSE', 'SEEK', 'RESUME']);
  const versions = commands.map(({expectedVersion}) => expectedVersion);
  expect(versions).toEqual(versions.map((_, i) => versions[0]! + i));
}, 15_000);

test('재생 중 타임바를 누를 때 잠깐 멈추는 것은 보내지 않고 위치만 보낸다', async () => {
  await openPlaying();
  const {actions} = recordCommands();
  changeState(PAUSED, 100);
  await wait(50);
  changeState(BUFFERING);
  await wait(50);
  changeState(PLAYING);
  await waitFor(() => expect(playback().positionMs).toBe(100_000));
  await wait(500);
  expect(actions()).toEqual(['SEEK']);
  expect(playback().state).toBe('PLAYING');
});

test('방의 상태를 따라 바뀌거나 불러오느라 멈춘 것은 다시 보내지 않는다', async () => {
  const {user} = await openPlaying();
  const {actions} = recordCommands();
  changeState(BUFFERING);
  await wait(800);
  changeState(PLAYING);
  await wait(500);
  expect(actions()).toEqual([]);

  // MoPL 버튼으로 옮기고 멈추면 플레이어도 따라 바뀌지만 그 버튼의 명령만 간다
  const slider = screen.getByRole('slider', {name: '재생 위치'});
  fireEvent.change(slider, {target: {value: 90_000}});
  fireEvent.pointerUp(slider);
  await waitFor(() => expect(lastPlayer().seconds).toBeCloseTo(90, 0));
  changeState(BUFFERING);
  await wait(100);
  changeState(PLAYING);
  await wait(500);
  await user.click(screen.getByRole('button', {name: '일시정지'}));
  await screen.findByRole('button', {name: '재생'});
  changeState(PAUSED);
  await wait(500);
  expect(actions()).toEqual(['SEEK', 'PAUSE']);

  await user.click(screen.getByRole('button', {name: '재생'}));
  await screen.findByRole('button', {name: '일시정지'});
  changeState(PLAYING);
  await wait(500);
  expect(actions()).toEqual(['SEEK', 'PAUSE', 'RESUME']);
}, 15_000);

test('응답을 기다리는 동안 이어서 조작하면 마지막 결과만 새 버전으로 보낸다', async () => {
  const {roomId} = await openPlaying();
  let connection!: MockConnection;
  const {commands, actions} = recordCommands((_command, from) => {
    connection = from;
    return commands.length === 1;
  });
  changeState(PAUSED);
  await waitFor(() => expect(actions()).toEqual(['PAUSE']));

  lastPlayer().seconds = 40;
  await wait(200);
  changeState(PLAYING);
  await wait(200);
  lastPlayer().seconds = 120;
  await wait(600);
  expect(actions()).toEqual(['PAUSE']);

  act(() => void controlPlayback(roomId, connection.connectionId, commands[0]!));
  await waitFor(() => expect(playback()).toMatchObject({state: 'PLAYING', positionMs: 120_000}));
  await wait(500);
  expect(actions()).toEqual(['PAUSE', 'SEEK', 'RESUME']);
  expect(lastPlayer()).toMatchObject({state: PLAYING, seconds: 120});
});

test('거절되면 이유를 알리고 다시 보내지 않으며, 플레이어를 방의 상태로 되돌린다', async () => {
  const {roomId} = await openPlaying();
  const {commands, actions} = recordCommands(() => {
    // 조작한 순간 다른 회원이 들어와 버전이 오른다.
    if (commands.length === 1) addMember(roomId, createMember(findUser('하린'), 'VIEWER', null));
    return false;
  });
  const {player} = lastPlayer();
  vi.mocked(player.playVideo).mockClear();
  changeState(PAUSED);
  expect(await screen.findByText(/그사이 방 상태가 바뀌었습니다/)).toBeInTheDocument();
  await waitFor(() => expect(player.playVideo).toHaveBeenCalled());
  changeState(PLAYING);
  await wait(600);
  expect(actions()).toEqual(['PAUSE']);
  expect(playback().state).toBe('PLAYING');

  // 다시 조작하면 새 버전으로 보낸다
  changeState(PAUSED);
  await waitFor(() => expect(playback().state).toBe('PAUSED'));
  expect(commands[1]!.expectedVersion).toBe(commands[0]!.expectedVersion + 1);
});

test('응답이 없으면 방의 상태를 다시 조회해 플레이어를 되돌린다', async () => {
  await openPlaying();
  const {actions} = recordCommands(() => true);
  changeState(PAUSED, 100);
  await waitFor(() => expect(actions()).toEqual(['PAUSE']));
  await wait(4000);
  // 기다리는 동안에는 방장이 옮긴 것을 되돌리지 않는다
  expect(lastPlayer()).toMatchObject({state: PAUSED, seconds: 100});

  await waitFor(() => expect(lastPlayer().state).toBe(PLAYING), {timeout: 3000});
  expect(lastPlayer().seconds).toBeLessThan(20);
  await wait(500);
  expect(actions()).toEqual(['PAUSE']);
}, 15_000);

test('응답을 기다리는 동안 영상 끝으로 옮겨도 끝난 상태가 된다', async () => {
  const {roomId} = await openPlaying();
  let connection!: MockConnection;
  const {commands, actions} = recordCommands((_command, from) => {
    connection = from;
    return commands.length === 1;
  });
  changeState(PLAYING, 100);
  await waitFor(() => expect(actions()).toEqual(['SEEK']));
  changeState(ENDED, 201);
  await wait(500);
  act(() => void controlPlayback(roomId, connection.connectionId, commands[0]!));
  expect(await screen.findByText('영상이 끝났습니다', undefined, {timeout: 3000})).toBeInTheDocument();
  expect(actions()).toEqual(['SEEK', 'SEEK', 'ENDED']);
});

test('영상을 새로 고르면 앞 영상의 조작을 이어 가지 않고 멈춘 채 준비한다', async () => {
  const {user, roomId} = await openPlaying();
  const {video} = db.playlists[0]!.items[1]!;
  act(() => void changeQueue(roomId, queue => [...queue, toQueueItem(video)]));
  const {actions} = recordCommands();
  changeState(PAUSED);
  await user.click(await screen.findByRole('button', {name: '다음 영상'}));
  await waitFor(() => expect(lastPlayer().videoId).toBe(video.youtubeVideoId));
  await wait(600);
  expect(actions().at(-1)).toBe('NEXT');
  expect(playback()).toMatchObject({state: 'PAUSED', positionMs: 0});
  expect(lastPlayer().player.playVideo).not.toHaveBeenCalled();
});

test('방장이 재생 속도를 바꾸면 되돌린다', async () => {
  await openWithVideo();
  const {player, events} = lastPlayer();
  act(() => events.onPlaybackRateChange?.({target: player, data: 2}));
  expect(player.setPlaybackRate).toHaveBeenCalledWith(1);
});

test('참여자의 플레이어에는 조작 버튼이 없고, 상태가 바뀌어도 명령을 보내지 않는다', async () => {
  const mockRoom = createRoom(db.contents[0]!, '민지 방', createMember(findUser('민지'), 'HOST', 'minji'));
  saveRooms([...loadRooms(), mockRoom]);
  const {id} = mockRoom.room;
  const room = changeQueue(id, () => db.playlists[0]!.items.map(({video}) => toQueueItem(video)));
  controlPlayback(id, 'minji', {commandId: 'play', expectedVersion: room.version, action: 'PLAY'});
  signInAs('jisu@example.com');
  await openRoom('민지 방 입장');
  await waitFor(() => expect(lastPlayer().player.playVideo).toHaveBeenCalled());
  expect(lastPlayer().playerVars).toMatchObject({controls: 0, disablekb: 1});

  const {actions} = recordCommands();
  changeState(PAUSED, 100);
  await wait(800);
  expect(actions()).toEqual([]);
  // 확인할 때(5초마다) 방의 상태로 돌아온다
  await waitFor(() => expect(lastPlayer().state).toBe(PLAYING), {timeout: 6000});
  expect(lastPlayer().seconds).toBeLessThan(20);
}, 15_000);
