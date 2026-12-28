import {screen, waitFor, within} from '@testing-library/react';
import type {UserEvent} from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {toast} from 'sonner';
import {afterEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {createVideo} from '@/mocks/playlistSeed';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

async function fill(user: UserEvent, label: string, text: string) {
  const input = screen.getByLabelText(label);
  await user.clear(input);
  await user.click(input);
  await user.paste(text);
}

afterEach(() => void toast.dismiss()); // 안내는 화면 밖에 저장돼 다음 테스트에도 보인다

const add = async (user: UserEvent, url: string) => {
  await fill(user, '영상', url);
  await user.click(screen.getByRole('button', {name: '추가'}));
};
const addedTitles = () =>
  within(screen.getByRole('list', {name: '추가한 영상'}))
    .getAllByRole('listitem')
    .map(item => item.querySelector('p')!.textContent);

async function openDialog() {
  signInAs('jisu@example.com');
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  await user.click(await screen.findByRole('button', {name: '플레이리스트 만들기'}));
  return user;
}

test('영상을 한 개 이상 추가해야 만들 수 있고, 쓸 수 없는 영상이면 이유를 보여준다', async () => {
  const user = await openDialog();
  const submit = screen.getByRole('button', {name: '만들기'});
  await user.click(submit);
  expect(screen.getByText('제목과 설명을 모두 입력해주세요.')).toBeInTheDocument();
  await fill(user, '제목', '새로 만든 목록');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await fill(user, '설명', '등대 영상 모음');
  await user.click(submit);
  expect(screen.getByText('영상을 한 개 이상 추가해 주세요.')).toBeInTheDocument();

  await add(user, 'https://youtu.be/dQ1moplLOCK');
  expect(await screen.findByText(/재생할 수 없는 영상입니다/)).toBeInTheDocument();

  // 적어 두고 추가하지 않은 링크를 빠뜨리지 않는다
  await fill(user, '영상', 'https://youtu.be/dQ1mopl0002');
  await user.click(submit);
  expect(screen.getByText('입력한 링크를 추가하거나 지워 주세요.')).toBeInTheDocument();
});

test('링크를 추가해도 앞의 영상이 남고, 추가한 순서대로 모두 넣어 만든다', async () => {
  const user = await openDialog();
  await fill(user, '제목', '여러 영상 목록');
  await fill(user, '설명', '등대 영상 모음');
  await add(user, 'https://youtu.be/dQ1mopl0002');
  expect(await screen.findByText('배우 인터뷰 전체 영상')).toBeInTheDocument();
  expect(screen.getByLabelText('영상')).toHaveValue('');
  // Enter를 눌러도 만들지 않고 링크를 추가한다
  await fill(user, '영상', 'https://youtu.be/dQ1mopl0001');
  await user.keyboard('{Enter}');
  await waitFor(() => expect(addedTitles()).toEqual(['배우 인터뷰 전체 영상', '등대 메이킹 필름']));

  await add(user, 'https://www.youtube.com/watch?v=dQ1mopl0001');
  expect(await screen.findByText('이미 추가한 영상입니다.')).toBeInTheDocument();
  await add(user, 'https://youtu.be/dQ1mopl0003');
  await waitFor(() => expect(addedTitles()).toHaveLength(3));
  await user.click(screen.getByRole('button', {name: '유튜브 영상 (dQ1mopl0003) 빼기'}));
  expect(addedTitles()).toHaveLength(2);

  // 영상 추가 API를 따로 부르지 않고 한 번에 만든다
  server.use(http.post('/api/playlists/:playlistId/items', () => HttpResponse.json({message: '실패'}, {status: 500})));
  await user.click(screen.getByRole('button', {name: '만들기'}));
  expect(await screen.findByRole('heading', {level: 1, name: '여러 영상 목록'})).toBeInTheDocument();
  const playlists = db.playlists.filter(({title}) => title === '여러 영상 목록');
  expect(playlists.map(({items}) => items.map(({video}) => video.youtubeVideoId))).toEqual([
    ['dQ1mopl0002', 'dQ1mopl0001'],
  ]);
  expect(screen.getByRole('heading', {name: '영상 목록 2'})).toBeInTheDocument();
});

test('만드는 순간 쓸 수 없게 된 영상이 있으면 아무것도 만들지 않고, 뺀 뒤 다시 만들 수 있다', async () => {
  // 확인할 때는 쓸 수 있었지만 만들 때는 막힌 영상
  const blocked = createVideo('dQ1moplLOCK', '곧 막힐 영상', '무비채널', 100);
  server.use(http.post('/api/videos/preview', () => HttpResponse.json(blocked), {once: true}));
  const count = db.playlists.length;
  const user = await openDialog();
  await fill(user, '제목', '다시 만든 목록');
  await fill(user, '설명', '등대 영상 모음');
  await add(user, 'https://youtu.be/dQ1moplLOCK');
  await waitFor(() => expect(addedTitles()).toEqual(['곧 막힐 영상']));
  await add(user, 'https://youtu.be/dQ1mopl0002');
  await waitFor(() => expect(addedTitles()).toHaveLength(2));

  await user.click(screen.getByRole('button', {name: '만들기'}));
  expect(await screen.findByText(/재생할 수 없는 영상입니다/)).toBeInTheDocument();
  expect(db.playlists).toHaveLength(count);
  expect(addedTitles()).toHaveLength(2);

  await user.click(screen.getByRole('button', {name: '곧 막힐 영상 빼기'}));
  await user.click(screen.getByRole('button', {name: '만들기'}));
  expect(await screen.findByRole('heading', {level: 1, name: '다시 만든 목록'})).toBeInTheDocument();
  expect(db.playlists).toHaveLength(count + 1);
});

test('만든 플레이리스트가 이미 불러온 목록에도 보인다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/playlists');
  await user.click(await screen.findByRole('link', {name: '밤의 등대'}));
  await user.click(await screen.findByRole('button', {name: '플레이리스트 만들기'}));

  await fill(user, '제목', '새로 만든 목록');
  await fill(user, '설명', '등대 영상 모음');
  await add(user, 'https://youtu.be/dQ1mopl0001');
  await screen.findByText('등대 메이킹 필름');
  await user.click(screen.getByRole('button', {name: '만들기'}));

  expect(await screen.findByText('플레이리스트를 만들었습니다.')).toBeInTheDocument();
  // 창이 닫히기 전에는 뒤의 메뉴가 화면 읽기에서 빠져 있다.
  await user.click(await screen.findByRole('link', {name: '플레이리스트'}));
  const group = await screen.findByRole('region', {name: '밤의 등대'});
  expect(await within(group).findByRole('heading', {name: '새로 만든 목록'})).toBeInTheDocument();
});
