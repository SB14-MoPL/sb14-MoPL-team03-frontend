import {screen, waitFor, within} from '@testing-library/react';
import type {UserEvent} from '@testing-library/user-event';
import {http, HttpResponse} from 'msw';
import {toast} from 'sonner';
import {afterEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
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

  await user.click(screen.getByRole('button', {name: '만들기'}));
  expect(await screen.findByRole('heading', {level: 1, name: '여러 영상 목록'})).toBeInTheDocument();
  const playlists = db.playlists.filter(({title}) => title === '여러 영상 목록');
  expect(playlists.map(({items}) => items.map(({video}) => video.youtubeVideoId))).toEqual([
    ['dQ1mopl0002', 'dQ1mopl0001'],
  ]);
  expect(screen.getByRole('heading', {name: '영상 목록 2'})).toBeInTheDocument();
});

test('만든 뒤 일부 영상을 넣지 못하면 나머지는 넣고 어떤 영상인지 알린다', async () => {
  server.use(
    http.post('/api/playlists/:playlistId/items', async ({request}) => {
      const {url} = (await request.clone().json()) as {url: string};
      if (url.endsWith('0001')) return HttpResponse.json({message: '실패'}, {status: 503});
    }),
  );
  const user = await openDialog();
  await fill(user, '제목', '일부 실패 목록');
  await fill(user, '설명', '등대 영상 모음');
  for (const [i, id] of ['dQ1mopl0002', 'dQ1mopl0001', 'dQ1mopl0003'].entries()) {
    await add(user, `https://youtu.be/${id}`);
    await waitFor(() => expect(addedTitles()).toHaveLength(i + 1));
  }
  await user.click(screen.getByRole('button', {name: '만들기'}));
  expect(await screen.findByText(/추가하지 못한 영상이 있습니다.*: 등대 메이킹 필름$/)).toBeInTheDocument();
  expect(await screen.findByRole('heading', {level: 1, name: '일부 실패 목록'})).toBeInTheDocument();
  expect(screen.getByRole('heading', {name: '영상 목록 2'})).toBeInTheDocument();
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
