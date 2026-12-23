import {screen, waitFor, within} from '@testing-library/react';
import {delay, http} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

test('리뷰를 쓰고 고치고 지우면 내 리뷰와 평점이 바뀐다', async () => {
  signInAs('jisu@example.com');
  const content = db.contents.find(({title}) => title === '느린 기차')!;
  const user = renderApp(`/contents/${content.id}`);

  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  await user.click(await screen.findByRole('button', {name: '리뷰 작성하기'}));

  // 별점 없이는 등록되지 않는다
  await user.type(screen.getByLabelText('리뷰 내용'), '창밖 풍경이 좋습니다.');
  await user.click(screen.getByRole('button', {name: '등록'}));
  expect(screen.getByRole('alert')).toHaveTextContent('별점을 선택해주세요');

  await user.click(screen.getByRole('button', {name: '4점'}));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.clear(screen.getByLabelText('리뷰 내용'));
  await user.click(screen.getByRole('button', {name: '등록'}));
  expect(screen.getByRole('alert')).toHaveTextContent('리뷰 내용을 작성해주세요');
  await user.type(screen.getByLabelText('리뷰 내용'), '창밖 풍경이 좋습니다.');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '등록'}));

  expect(await screen.findByRole('heading', {name: '내 리뷰'})).toBeInTheDocument();
  const dialog = screen.getByRole('dialog', {name: '리뷰 1'});
  expect(within(dialog).getAllByText('창밖 풍경이 좋습니다.')).toHaveLength(1);
  expect(within(dialog).queryByRole('button', {name: '리뷰 작성하기'})).not.toBeInTheDocument();
  expect(screen.getByText(/4\.0 \(1\)/)).toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '내 리뷰 수정'}));
  await user.click(screen.getByRole('button', {name: '2점'}));
  await user.click(screen.getByRole('button', {name: '수정'}));
  expect(await screen.findByText(/2\.0 \(1\)/)).toBeInTheDocument();

  await user.click(await screen.findByRole('button', {name: '내 리뷰 삭제'}));
  await user.click(screen.getByRole('button', {name: '삭제'}));
  expect(await screen.findByText('아직 리뷰가 없습니다.')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', {name: '리뷰 작성하기'})).toBeInTheDocument());
});

test('다른 회원의 리뷰는 관리자만 고칠 수 있다', async () => {
  const path = `/contents/${db.contents[0]!.id}`;
  signInAs('jisu@example.com');
  const user = renderApp(path);
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  await screen.findByText('음악이 오래 남습니다.');
  expect(screen.queryByRole('button', {name: '민지님 리뷰 수정'})).not.toBeInTheDocument();
});

test('관리자에게는 모든 리뷰에 수정과 삭제 버튼이 보인다', async () => {
  signInAs('admin@example.com');
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  expect(await screen.findByRole('button', {name: '민지님 리뷰 수정'})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '민지님 리뷰 삭제'})).toBeInTheDocument();
});

test('리뷰를 삭제하는 동안에는 취소할 수 없다', async () => {
  server.use(http.delete('/api/reviews/:reviewId', () => delay('infinite')));
  signInAs('jisu@example.com');
  const user = renderApp(`/contents/${db.contents[1]!.id}`); // 지수가 리뷰를 쓴 작품
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  await user.click(await screen.findByRole('button', {name: '내 리뷰 삭제'}));
  await user.click(screen.getByRole('button', {name: '삭제'}));

  expect(screen.getByRole('button', {name: '취소'})).toBeDisabled();
});
