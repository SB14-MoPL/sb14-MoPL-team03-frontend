import {screen, within} from '@testing-library/react';
import type {UserEvent} from '@testing-library/user-event';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';

async function fill(user: UserEvent, label: string, text: string) {
  const input = screen.getByLabelText(label);
  await user.clear(input);
  await user.click(input);
  await user.paste(text);
}

test('첫 영상의 링크를 확인해야 만들 수 있고, 쓸 수 없는 영상이면 이유를 보여준다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  await user.click(await screen.findByRole('button', {name: '플레이리스트 만들기'}));

  const submit = screen.getByRole('button', {name: '만들기'});
  await user.click(submit);
  expect(screen.getByText('제목과 설명을 모두 입력해주세요.')).toBeInTheDocument();
  await fill(user, '제목', '새로 만든 목록');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await fill(user, '설명', '등대 영상 모음');

  await fill(user, '첫 영상', 'https://youtu.be/dQ1moplLOCK');
  await user.click(screen.getByRole('button', {name: '확인'}));
  expect(await screen.findByText(/재생할 수 없는 영상입니다/)).toBeInTheDocument();

  await fill(user, '첫 영상', 'https://youtu.be/dQ1mopl0001');
  await user.click(screen.getByRole('button', {name: '확인'}));
  expect(await screen.findByText('등대 메이킹 필름')).toBeInTheDocument();

  // 확인한 뒤 링크를 바꾸면 다시 확인해야 한다
  await fill(user, '첫 영상', 'https://youtu.be/dQ1mopl0002');
  await user.click(submit);
  expect(screen.getByText('첫 영상의 링크를 확인해 주세요.')).toBeInTheDocument();
});

test('만든 플레이리스트가 이미 불러온 목록에도 보인다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/playlists');
  await user.click(await screen.findByRole('link', {name: '밤의 등대'}));
  await user.click(await screen.findByRole('button', {name: '플레이리스트 만들기'}));

  await fill(user, '제목', '새로 만든 목록');
  await fill(user, '설명', '등대 영상 모음');
  await fill(user, '첫 영상', 'https://youtu.be/dQ1mopl0001');
  await user.click(screen.getByRole('button', {name: '확인'}));
  await screen.findByText('등대 메이킹 필름');
  await user.click(screen.getByRole('button', {name: '만들기'}));

  expect(await screen.findByText('플레이리스트를 만들었습니다.')).toBeInTheDocument();
  // 창이 닫히기 전에는 뒤의 메뉴가 화면 읽기에서 빠져 있다.
  await user.click(await screen.findByRole('link', {name: '플레이리스트'}));
  const group = await screen.findByRole('region', {name: '밤의 등대'});
  expect(await within(group).findByRole('heading', {name: '새로 만든 목록'})).toBeInTheDocument();
});
