import {act, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {afterEach, expect, test, vi} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd, server} from '@/test/setup';

const open = (title: string) => renderApp(`/playlists/${db.playlists.find(playlist => playlist.title === title)!.id}`);
const videos = () =>
  screen.getAllByRole('button', {name: / 미리보기$/}).map(button => button.getAttribute('aria-label'));

afterEach(() => {
  delete window.YT;
});

test('작성자가 아니면 볼 수만 있고, 영상을 추가한 순서로 이어서 불러온다', async () => {
  signInAs('jisu@example.com');
  open('등대 예고편 모음');

  expect(await screen.findByRole('heading', {name: '등대 예고편 모음'})).toBeInTheDocument();
  expect(screen.getByRole('link', {name: '밤의 등대'})).toHaveAttribute('href', `/contents/${db.contents[0]!.id}`);
  for (const name of [/옵션$/, '영상 추가', /빼기$/]) {
    expect(screen.queryByRole('button', {name})).not.toBeInTheDocument();
  }
  expect(videos()).toHaveLength(5);
  act(scrollToEnd);
  await waitFor(() => expect(videos()).toEqual(db.playlists[0]!.items.map(({video}) => `${video.title} 미리보기`)));
});

test('관리자는 다른 회원의 플레이리스트도 고칠 수 있다', async () => {
  signInAs('admin@example.com');
  const user = open('등대 예고편 모음');
  await user.click(await screen.findByRole('button', {name: '등대 예고편 모음 옵션'}));
  expect(screen.getByRole('button', {name: '수정'})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '삭제'})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '영상 추가'})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '공식 예고편 빼기'})).toBeInTheDocument();
});

test('영상을 추가하고 빼며, 중복 영상과 마지막 영상은 이유를 알리고 거절한다', async () => {
  signInAs('jisu@example.com');
  const user = open('1화 하이라이트');

  await user.click(await screen.findByRole('button', {name: '1화 요약 빼기'}));
  await user.click(within(screen.getByRole('dialog', {name: '마지막 영상은 뺄 수 없습니다'})).getByText('닫기'));

  const link = screen.getByLabelText('추가할 유튜브 링크');
  await user.type(link, 'https://youtu.be/dQ1moplLOCK{Enter}');
  expect(await screen.findByText(/재생할 수 없는 영상입니다/)).toBeInTheDocument();
  await user.clear(link);
  await user.type(link, 'https://youtu.be/dQ1mopl0001{Enter}');
  expect(await screen.findByRole('button', {name: '등대 메이킹 필름 미리보기'})).toBeInTheDocument();
  await waitFor(() => expect(link).toHaveValue(''));

  await user.type(link, 'https://www.youtube.com/watch?v=dQ1mopl0001{Enter}');
  expect(await screen.findByText('이미 이 플레이리스트에 있는 영상입니다.')).toBeInTheDocument();
  expect(videos()).toHaveLength(2);

  await user.click(screen.getByRole('button', {name: '1화 요약 빼기'}));
  await user.click(screen.getByRole('button', {name: '빼기'}));
  await waitFor(() => expect(videos()).toEqual(['등대 메이킹 필름 미리보기']));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('상세만 다시 불러오지 못해도 영상 수가 맞고 영상을 뺄 수 있다', async () => {
  signInAs('jisu@example.com');
  const user = open('1화 하이라이트');
  const link = await screen.findByLabelText('추가할 유튜브 링크');
  server.use(http.get('/api/playlists/:playlistId', () => HttpResponse.json({message: '실패'}, {status: 400})));

  await user.click(link);
  await user.paste('https://youtu.be/dQ1mopl0001');
  await user.click(screen.getByRole('button', {name: '영상 추가'}));
  await waitFor(() => expect(videos()).toHaveLength(2));
  expect(screen.getByRole('heading', {name: '영상 목록 2'})).toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '1화 요약 빼기'}));
  await user.click(screen.getByRole('button', {name: '빼기'}));
  await waitFor(() => expect(videos()).toEqual(['등대 메이킹 필름 미리보기']));
  await user.click(await screen.findByRole('button', {name: '등대 메이킹 필름 빼기'}));
  expect(screen.getByRole('dialog', {name: '마지막 영상은 뺄 수 없습니다'})).toBeInTheDocument();
});

test('긴 목록에 영상을 추가하면 끝까지 불러와 새 영상을 보여준다', async () => {
  const {items} = db.playlists.find(({title}) => title === '1화 하이라이트')!;
  for (let position = 2; position <= 18; position++) {
    items.push({...items[0]!, id: `item-${position}`, position});
  }
  signInAs('jisu@example.com');
  const user = open('1화 하이라이트');
  const link = await screen.findByLabelText('추가할 유튜브 링크');
  expect(videos()).toHaveLength(5);
  const list = screen.getAllByRole('button', {name: / 미리보기$/})[0]!.closest('ul')!.parentElement!;
  Object.defineProperty(list, 'scrollHeight', {value: 1900});

  await user.click(link);
  await user.paste('https://youtu.be/dQ1mopl0001');
  await user.click(screen.getByRole('button', {name: '영상 추가'}));
  await waitFor(() => expect(videos().at(-1)).toBe('등대 메이킹 필름 미리보기'));
  expect(videos()).toHaveLength(19);
  await waitFor(() => expect(list.scrollTop).toBe(1900));
});

test('제목을 고치고, 삭제하면 목록에서도 사라진다', async () => {
  signInAs('jisu@example.com');
  const user = open('1화 하이라이트');

  await user.click(await screen.findByRole('button', {name: '1화 하이라이트 옵션'}));
  await user.click(screen.getByRole('button', {name: '수정'}));
  await user.click(screen.getByRole('button', {name: '저장'}));
  expect(screen.getByRole('alert')).toHaveTextContent('바뀐 내용이 없습니다.');
  await user.type(screen.getByLabelText('제목'), ' 모음');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '저장'}));
  expect(await screen.findByRole('heading', {name: '1화 하이라이트 모음'})).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  // 창을 닫으면 메뉴 버튼으로 초점이 돌아온다
  const menu = screen.getByRole('button', {name: '1화 하이라이트 모음 옵션'});
  await waitFor(() => expect(menu).toHaveFocus());
  await user.click(menu);
  await user.click(screen.getByRole('button', {name: '삭제'}));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', {name: '삭제'}));
  expect(await screen.findByRole('heading', {name: '범인 추리 모음'})).toBeInTheDocument();
  expect(screen.queryByText('1화 하이라이트 모음')).not.toBeInTheDocument();
});

test('옵션 메뉴는 키보드로 열고 고르며, Esc나 Tab으로 나가면 닫힌다', async () => {
  signInAs('jisu@example.com');
  const user = open('1화 하이라이트');
  const menu = await screen.findByRole('button', {name: '1화 하이라이트 옵션', expanded: false});
  menu.focus();
  await user.keyboard('{Enter}');
  expect(menu).toHaveAttribute('aria-expanded', 'true');
  await user.tab();
  expect(screen.getByRole('button', {name: '수정'})).toHaveFocus();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('button', {name: '수정'})).not.toBeInTheDocument();
  expect(menu).toHaveFocus();

  await user.keyboard('{Enter}');
  await user.tab();
  await user.tab();
  expect(screen.getByRole('button', {name: '삭제'})).toHaveFocus();
  await user.tab();
  expect(screen.queryByRole('button', {name: '삭제'})).not.toBeInTheDocument();
});

test('영상을 누르면 작은 플레이어가 뜨고, 재생할 수 없으면 이유를 보여준다', async () => {
  const destroy = vi.fn();
  const created: {videoId: string; fail: () => void}[] = [];
  window.YT = {
    Player: class {
      constructor(_element: HTMLElement, options: {videoId: string; events?: {onError?: (e: {data: number}) => void}}) {
        created.push({videoId: options.videoId, fail: () => options.events?.onError?.({data: 150})});
      }
      playVideo() {}
      pauseVideo() {}
      seekTo() {}
      getCurrentTime() {
        return 0;
      }
      getPlayerState() {
        return 1;
      }
      setPlaybackRate() {}
      destroy = destroy;
    },
  };
  signInAs('jisu@example.com');
  const user = open('등대 예고편 모음');

  await user.click(await screen.findByRole('button', {name: '감독 인터뷰 미리보기'}));
  expect(await screen.findByRole('region', {name: '감독 인터뷰 미리보기'})).toBeInTheDocument();
  await waitFor(() => expect(created.at(-1)?.videoId).toBe('eRsGyueVLvQ'));

  await user.click(screen.getByRole('button', {name: '공식 예고편 미리보기'}));
  await waitFor(() => expect(created.at(-1)?.videoId).toBe('aqz-KE-bpKQ'));
  expect(destroy).toHaveBeenCalledTimes(1);
  act(() => created.at(-1)!.fail());
  expect(screen.getByRole('alert')).toHaveTextContent('재생할 수 없는 영상입니다');

  await user.click(screen.getByRole('button', {name: '미리보기 닫기'}));
  expect(screen.queryByRole('region', {name: /미리보기/})).not.toBeInTheDocument();
  expect(destroy).toHaveBeenCalledTimes(2);
});

test('없는 플레이리스트면 이유를 보여준다', async () => {
  signInAs('jisu@example.com');
  renderApp('/playlists/00000000-0000-4000-8000-000000000000');
  expect(await screen.findByText('요청한 리소스를 찾을 수 없습니다.')).toBeInTheDocument();
});
