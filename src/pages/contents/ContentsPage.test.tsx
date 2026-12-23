import {act, screen, waitFor} from '@testing-library/react';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd} from '@/test/setup';

const cards = () => screen.getAllByRole('heading', {level: 2}).map(heading => heading.textContent);

test('끝까지 스크롤하면 다음 18개를 이어서 불러온다', async () => {
  signInAs('jisu@example.com');
  renderApp('/contents');

  await screen.findByText('밤의 등대');
  expect(cards()).toHaveLength(18);

  act(scrollToEnd);
  await waitFor(() => expect(cards()).toEqual(db.contents.map(content => content.title)));
  expect(cards()).toHaveLength(36);
});

test('검색어와 유형으로 거른다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/contents');
  await screen.findByText('밤의 등대');

  await user.type(screen.getByLabelText('검색어를 입력하세요'), '축구');
  await waitFor(() => expect(cards()).toEqual(['한강 FC 대 남산 유나이티드', '여자 축구 개막전']));

  await user.click(screen.getByRole('button', {name: '영화'}));
  expect(await screen.findByText('콘텐츠가 없습니다.')).toBeInTheDocument();
});

test('이미 본 정렬로 돌아와도 첫 페이지부터 다시 불러온다', async () => {
  signInAs('jisu@example.com');
  const user = renderApp('/contents');
  await screen.findByText('밤의 등대');
  act(scrollToEnd);
  await waitFor(() => expect(cards()).toHaveLength(36));

  await user.selectOptions(screen.getByLabelText('정렬'), '평점순');
  await waitFor(() => expect(cards()[0]).toBe('한강 FC 대 남산 유나이티드'));
  await user.selectOptions(screen.getByLabelText('정렬'), '최신순');
  await waitFor(() => expect(cards()[0]).toBe('밤의 등대'));
  expect(cards()).toHaveLength(18);
});
