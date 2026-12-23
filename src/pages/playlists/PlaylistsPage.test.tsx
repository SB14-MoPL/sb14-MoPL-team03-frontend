import {act, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd, server} from '@/test/setup';

const groups = () => screen.getAllByRole('heading', {level: 2}).map(heading => heading.textContent);
const titles = (group: string) =>
  within(screen.getByRole('region', {name: group}))
    .getAllByRole('heading', {level: 3})
    .map(heading => heading.textContent);

test('작품별로 묶고, 작품과 묶음 안의 목록을 각각 이어서 불러온다', async () => {
  signInAs('jisu@example.com');
  renderApp('/playlists');

  await screen.findByRole('region', {name: '밤의 등대'});
  expect(groups()).toEqual(db.contents.slice(0, 4).map(content => content.title));
  expect(titles('밤의 등대')).toHaveLength(5);

  act(scrollToEnd);
  await waitFor(() => expect(groups()).toHaveLength(6));
  await waitFor(() => expect(titles('밤의 등대')).toHaveLength(10));
  act(scrollToEnd);
  await waitFor(() => expect(titles('밤의 등대')).toHaveLength(11));
  expect(new Set(titles('밤의 등대')).size).toBe(11);
});

test('유형과 정렬, 검색어를 바꾸면 처음부터 다시 불러온다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/playlists');
  await screen.findByRole('region', {name: '밤의 등대'});
  act(scrollToEnd);
  await waitFor(() => expect(titles('밤의 등대')).toHaveLength(10));

  // 좋아요 수가 같으면 먼저 만든 목록이 앞이다
  await user.selectOptions(screen.getByLabelText('정렬'), '좋아요순');
  await waitFor(() =>
    expect(titles('밤의 등대')).toEqual([
      '촬영지 여행',
      '등대 예고편 모음',
      '배우 다른 작품',
      '명대사 다시 보기',
      '배경 음악만',
    ]),
  );

  await user.click(screen.getByRole('button', {name: '스포츠'}));
  await waitFor(() => expect(groups()).toEqual(['한강 FC 대 남산 유나이티드', '겨울 마라톤']));

  // 작성자 이름, 작품 제목으로도 찾는다
  await user.click(screen.getByRole('button', {name: '전체'}));
  await user.type(screen.getByLabelText('제목, 콘텐츠, 작성자 검색'), '지수');
  await waitFor(() => expect(groups()).toEqual(['골목 탐정단']));
  await user.clear(screen.getByLabelText('제목, 콘텐츠, 작성자 검색'));
  await user.type(screen.getByLabelText('제목, 콘텐츠, 작성자 검색'), '새벽 주방');
  await waitFor(() => expect(titles('새벽 주방')).toEqual(['야식 만들기']));

  await user.type(screen.getByLabelText('제목, 콘텐츠, 작성자 검색'), '없음');
  expect(await screen.findByText('플레이리스트가 없습니다.')).toBeInTheDocument();
});

test('이미 본 정렬이나 유형으로 돌아와도 첫 페이지와 처음 위치에서 시작한다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/playlists');
  await screen.findByRole('region', {name: '밤의 등대'});
  const row = () => screen.getByRole('region', {name: '밤의 등대'}).querySelector('ul')!.parentElement!;
  const readMore = async () => {
    await waitFor(() => expect(titles('밤의 등대')).toHaveLength(5));
    act(scrollToEnd);
    await waitFor(() => expect(titles('밤의 등대')).toHaveLength(10));
    row().scrollLeft = 500;
  };

  await readMore();
  await user.selectOptions(screen.getByLabelText('정렬'), '좋아요순');
  await waitFor(() => expect(titles('밤의 등대')[0]).toBe('촬영지 여행'));
  await readMore();
  await user.selectOptions(screen.getByLabelText('정렬'), '최신순');
  await waitFor(() => expect(titles('밤의 등대')[0]).toBe('등대 예고편 모음'));
  expect(titles('밤의 등대')).toHaveLength(5);
  expect(row().scrollLeft).toBe(0);

  await readMore();
  await user.click(screen.getByRole('button', {name: '영화'}));
  await waitFor(() => expect(groups()).toEqual(['밤의 등대', '여름의 끝']));
  expect(titles('밤의 등대')).toHaveLength(5);
  expect(row().scrollLeft).toBe(0);
});

test('불러오지 못하면 이유를 보여주고 다시 시도할 수 있다', async () => {
  server.use(
    http.get('/api/playlists', () => HttpResponse.json({message: '잠시 이용할 수 없습니다.'}, {status: 400}), {
      once: true,
    }),
  );
  signInAs('jisu@example.com');
  const user = renderApp('/playlists');
  expect(await screen.findByText('잠시 이용할 수 없습니다.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '다시 시도'}));
  expect(await screen.findByRole('region', {name: '밤의 등대'})).toBeInTheDocument();
});
