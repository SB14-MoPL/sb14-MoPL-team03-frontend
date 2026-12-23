import {screen, within} from '@testing-library/react';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';

test('첫 영상을 확인해 플레이리스트를 만들면 목록에 보인다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  await user.click(await screen.findByRole('link', {name: '플레이리스트'}));
  await screen.findByRole('region', {name: '밤의 등대'});
  await user.click(screen.getByRole('link', {name: '밤의 등대'}));

  await user.click(await screen.findByRole('button', {name: '플레이리스트 만들기'}));
  const submit = screen.getByRole('button', {name: '만들기'});
  const link = screen.getByLabelText('첫 영상');
  await user.click(submit);
  expect(screen.getByText('제목과 설명을 모두 입력해주세요.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('제목'), '새로 만든 목록');
  await user.type(screen.getByLabelText('설명'), '등대 영상 모음');

  // 쓸 수 없는 영상이면 이유를 보여준다
  await user.type(link, 'https://youtu.be/dQ1moplLOCK');
  await user.click(screen.getByRole('button', {name: '확인'}));
  expect(await screen.findByText(/재생할 수 없는 영상입니다/)).toBeInTheDocument();

  await user.clear(link);
  await user.type(link, 'https://youtu.be/dQ1mopl0001');
  await user.click(screen.getByRole('button', {name: '확인'}));
  expect(await screen.findByText('등대 메이킹 필름')).toBeInTheDocument();

  // 확인한 뒤 링크를 바꾸면 다시 확인해야 한다
  await user.type(link, '?t=1');
  await user.click(submit);
  expect(screen.getByText('첫 영상의 링크를 확인해 주세요.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '확인'}));
  await screen.findByText('등대 메이킹 필름');
  await user.click(submit);

  expect(await screen.findByText('플레이리스트를 만들었습니다.')).toBeInTheDocument();
  await user.click(screen.getByRole('link', {name: '플레이리스트'}));
  const group = await screen.findByRole('region', {name: '밤의 등대'});
  expect(await within(group).findByRole('heading', {name: '새로 만든 목록'})).toBeInTheDocument();
});
