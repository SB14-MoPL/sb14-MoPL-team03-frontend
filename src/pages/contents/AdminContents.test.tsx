import {screen, waitFor, within} from '@testing-library/react';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {findOpenRooms} from '@/mocks/rooms';
import {renderApp, signInAs} from '@/test/renderApp';

const cards = () => screen.getAllByRole('heading', {level: 2}).map(heading => heading.textContent);

async function openMenu(user: ReturnType<typeof renderApp>, title: string, item: string) {
  await user.click(await screen.findByRole('button', {name: `${title} 옵션`}));
  await user.click(screen.getByRole('button', {name: item}));
}

test('일반 회원에게는 등록, 수정, 삭제 버튼이 없다', async () => {
  signInAs('jisu@example.com');
  renderApp('/contents');
  await screen.findByText('밤의 등대');
  expect(screen.queryByRole('button', {name: /옵션$/})).not.toBeInTheDocument();
  expect(screen.queryByRole('button', {name: '콘텐츠 등록'})).not.toBeInTheDocument();
});

test('작품을 등록하면 목록 맨 앞에 보인다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/contents');
  await screen.findByText('밤의 등대');
  await user.click(screen.getByRole('button', {name: '콘텐츠 등록'}));

  await user.type(screen.getByLabelText(/^제목/), '파도의 기록');
  await user.click(screen.getByRole('button', {name: '등록'}));
  expect(screen.getByRole('alert')).toHaveTextContent('제목과 설명을 모두 입력해주세요.');

  await user.type(screen.getByLabelText(/^설명/), '바다를 기록한 사람들의 이야기');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('콘텐츠 유형 *'), 'TV 시리즈');
  await user.type(screen.getByLabelText('태그'), '바다, 다큐멘터리, ,바다');
  await user.upload(screen.getByLabelText(/썸네일 이미지/), new File(['poster'], 'poster.png', {type: 'image/png'}));
  expect(screen.getByText('poster.png')).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '등록'}));

  await waitFor(() => expect(cards()[0]).toBe('파도의 기록'));
  expect(db.contents.at(-1)).toMatchObject({
    type: 'tvSeries',
    description: '바다를 기록한 사람들의 이야기',
    tags: ['바다', '다큐멘터리'],
    thumbnailUrl: `data:image/png;base64,${btoa('poster')}`,
  });
});

test('작품을 고치면 목록과 상세에 반영된다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/contents');
  // 상세를 먼저 열어 캐시에 남긴다
  await user.click(await screen.findByRole('link', {name: /느린 기차/}));
  await screen.findByRole('heading', {name: '느린 기차', level: 1});
  await user.click(screen.getByRole('link', {name: '콘텐츠 같이 보기'}));

  await openMenu(user, '느린 기차', '수정');
  expect(screen.getByLabelText('콘텐츠 유형 *')).toBeDisabled();
  await user.clear(screen.getByLabelText(/^제목/));
  await user.type(screen.getByLabelText(/^제목/), '빠른 기차');
  await user.click(screen.getByRole('button', {name: '수정'}));

  await waitFor(() => expect(cards()).toContain('빠른 기차'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  await user.click(screen.getByRole('link', {name: /빠른 기차/}));
  expect(await screen.findByRole('heading', {name: '빠른 기차', level: 1})).toBeInTheDocument();
});

test('확인한 뒤 작품을 지우면 목록에서 사라지고 상세를 열 수 없다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/contents');

  await openMenu(user, '골목 탐정단', '삭제');
  const dialog = screen.getByRole('dialog', {name: '콘텐츠 삭제'});
  await user.click(within(dialog).getByRole('button', {name: '취소'}));
  expect(cards()).toContain('골목 탐정단');

  await openMenu(user, '골목 탐정단', '삭제');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', {name: '삭제'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(cards()).not.toContain('골목 탐정단');
  expect(db.contents.some(({title}) => title === '골목 탐정단')).toBe(false);
});

test('작품을 지우면 플레이리스트가 사라지고 열린 시청룸이 끝난다', async () => {
  signInAs('admin@example.com');
  const {id} = db.contents.find(({title}) => title === '밤의 등대')!;
  const user = renderApp('/playlists');
  await screen.findByRole('region', {name: '밤의 등대'});
  expect(findOpenRooms().some(({room}) => room.contentId === id)).toBe(true);

  await user.click(screen.getByRole('link', {name: '콘텐츠 같이 보기'}));
  await openMenu(user, '밤의 등대', '삭제');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', {name: '삭제'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  await user.click(screen.getByRole('link', {name: '플레이리스트'}));
  expect(await screen.findByRole('region', {name: '골목 탐정단'})).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('region', {name: '밤의 등대'})).not.toBeInTheDocument());
  expect(findOpenRooms().some(({room}) => room.contentId === id)).toBe(false);
});
