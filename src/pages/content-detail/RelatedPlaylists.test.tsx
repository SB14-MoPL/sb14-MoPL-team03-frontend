import {act, screen, waitFor} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd, server} from '@/test/setup';

const open = (title: string) => renderApp(`/contents/${db.contents.find(content => content.title === title)!.id}`);
const titles = () => screen.getAllByRole('heading', {level: 3}).map(heading => heading.textContent);

test('이어서 불러오고, 정렬을 바꾸면 순서가 바뀌고, 누르면 상세로 간다', async () => {
  signInAs('jisu@example.com');
  const user = open('밤의 등대');
  await screen.findByRole('heading', {name: '등대 예고편 모음'});
  // 좋아요에서 싫어요를 뺀 순서이고, 같으면 최신순이다
  expect(titles().slice(0, 2)).toEqual(['등대 예고편 모음', '촬영지 여행']);
  expect(titles()).toHaveLength(5);
  act(scrollToEnd);
  await waitFor(() => expect(titles()).toHaveLength(10));

  await user.selectOptions(screen.getByLabelText('정렬'), '최신순');
  await waitFor(() => expect(titles().slice(0, 2)).toEqual(['등대 예고편 모음', 'OST와 해석']));
  expect(titles()).toHaveLength(5);

  // 이미 본 정렬로 돌아와도 첫 페이지부터 다시 불러온다
  await user.selectOptions(screen.getByLabelText('정렬'), '관련도순');
  await waitFor(() => expect(titles().slice(0, 2)).toEqual(['등대 예고편 모음', '촬영지 여행']));
  expect(titles()).toHaveLength(5);
  await user.selectOptions(screen.getByLabelText('정렬'), '최신순');

  await user.click(await screen.findByRole('link', {name: /OST와 해석/}));
  expect(await screen.findByRole('heading', {level: 1, name: 'OST와 해석'})).toBeInTheDocument();
});

test('제목과 작성자로 찾고, 찾는 동안에도 제목 옆에는 전체 개수를 보여준다', async () => {
  signInAs('jisu@example.com');
  const user = open('밤의 등대');
  await screen.findByRole('heading', {name: '등대 예고편 모음'});
  const search = screen.getByLabelText('제목이나 작성자 검색');

  await user.click(search);
  await user.paste('민지');
  await waitFor(() => expect(titles()).toEqual(['등대 예고편 모음']));
  expect(screen.getByRole('heading', {name: '관련 플레이리스트 11'})).toBeInTheDocument();
  await user.clear(search);
  await user.click(search);
  await user.paste('없는 이름');
  expect(await screen.findByText('검색 결과가 없습니다.')).toBeInTheDocument();
  expect(screen.getByRole('heading', {name: '관련 플레이리스트 11'})).toBeInTheDocument();
});

test('연결된 플레이리스트가 없을 때와 불러오지 못했을 때를 알려준다', async () => {
  // 목록(5개씩)만 한 번 실패시킨다. 개수 조회는 그대로 둔다.
  let hasFailed = false;
  server.use(
    http.get('/api/contents/:contentId/playlists', ({request}) => {
      if (hasFailed || new URL(request.url).searchParams.get('limit') !== '5') return;
      hasFailed = true;
      return HttpResponse.json({message: '플레이리스트를 불러오지 못했습니다.'}, {status: 400});
    }),
  );
  signInAs('jisu@example.com');
  const user = open('느린 기차');
  expect(await screen.findByText('플레이리스트를 불러오지 못했습니다.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '다시 시도'}));
  expect(await screen.findByText(/연결된 플레이리스트가 없습니다/)).toBeInTheDocument();
  expect(screen.queryByLabelText('제목이나 작성자 검색')).not.toBeInTheDocument();
  expect(screen.getByRole('button', {name: '플레이리스트 만들기'})).toBeInTheDocument();
});
