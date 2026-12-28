import {screen, waitFor} from '@testing-library/react';
import {expect, vi} from 'vitest';
import type {PlaybackCommand} from '@/apis/types';
import {db} from '@/mocks/db';
import {channels} from '@/mocks/realtime/channels';
import type {MockConnection} from '@/mocks/realtime/stompServer';
import {findWatching} from '@/mocks/rooms';
import {renderApp, signInAs} from './renderApp';

export const findUser = (name: string) => db.users.find(user => user.name === name)!;

/** 첫 작품의 상세에서 버튼을 눌러 시청룸에 들어간다. */
export async function openRoom(button: string) {
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  if (button === '만들기') await user.click(await screen.findByRole('button', {name: '시청룸 만들기'}));
  const target = await screen.findByRole('button', {name: button});
  await waitFor(() => expect(target).toBeEnabled());
  await user.click(target);
  await screen.findByRole('region', {name: '재생 목록'});
  return user;
}

/** 방장이 보낸 재생 명령을 가로챈다. handle이 true를 돌려주면 서버까지 가지 않는다. */
export function interceptCommands(handle: (command: PlaybackCommand, connection: MockConnection) => boolean) {
  const channel = channels.find(
    ({kind, ...rest}) => kind === 'publish' && 'pattern' in rest && /playback$/.test(rest.pattern),
  )!;
  if (channel.kind !== 'publish') throw new Error('재생 채널이 없습니다.');
  const original = channel.handle;
  vi.spyOn(channel, 'handle').mockImplementation(request => {
    if (!handle(request.body as PlaybackCommand, request.connection)) original(request);
  });
}

/** 지수가 방장인 방을 만들고 영상 하나를 추가한다. */
export async function openWithVideo() {
  signInAs('jisu@example.com');
  const user = await openRoom('만들기');
  await user.type(screen.getByLabelText('추가할 유튜브 링크'), 'https://youtu.be/dQ1mopl0001{Enter}');
  const play = await screen.findByRole('button', {name: '재생'});
  return {user, play, roomId: findWatching(findUser('지수').id)!.room.room.id};
}
