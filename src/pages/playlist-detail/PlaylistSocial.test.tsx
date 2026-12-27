import {act, screen, waitFor, within} from '@testing-library/react';
import {delay, http, HttpResponse} from 'msw';
import {expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd, server} from '@/test/setup';

const open = (title: string) => renderApp(`/playlists/${db.playlists.find(playlist => playlist.title === title)!.id}`);
const comments = () =>
  screen
    .getAllByRole('listitem')
    .filter(item => within(item).queryByRole('time'))
    .map(item => item.querySelector('p')?.textContent);

test('좋아요와 싫어요는 하나만 고르고, 다시 누르면 취소된다', async () => {
  signInAs('minji@example.com');
  const user = open('등대 예고편 모음');

  await user.click(await screen.findByRole('button', {name: '좋아요 3'}));
  expect(await screen.findByRole('button', {name: '좋아요 4', pressed: true})).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '싫어요 0'}));
  expect(await screen.findByRole('button', {name: '싫어요 1', pressed: true})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '좋아요 3', pressed: false})).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '싫어요 1'}));
  expect(await screen.findByRole('button', {name: '싫어요 0', pressed: false})).toBeInTheDocument();
  await waitFor(() => expect(Object.keys(db.playlists[0]!.reactions)).toHaveLength(3));

  // 자기 플레이리스트는 구독할 수 없다
  expect(screen.queryByRole('button', {name: /^구독/})).not.toBeInTheDocument();
  expect(screen.getByText('구독자 2명')).toBeInTheDocument();
  expect(screen.queryByText(/알림을 받습니다/)).not.toBeInTheDocument();
});

test('구독 버튼 옆에 구독자 수와 새 영상 알림 안내를 보여주고, 반응은 따로 둔다', async () => {
  signInAs('jisu@example.com');
  const user = open('OST와 해석');
  const subscription = within(await screen.findByRole('group', {name: '구독'}));
  expect(subscription.getByText('구독자 0명')).toBeInTheDocument();
  expect(subscription.getByText('구독하면 새 영상이 추가될 때 알림을 받습니다.')).toBeInTheDocument();
  expect(subscription.queryByRole('button', {name: /좋아요/})).not.toBeInTheDocument();
  expect(within(screen.getByRole('group', {name: '반응'})).getAllByRole('button')).toHaveLength(2);

  await user.click(subscription.getByRole('button', {name: '구독'}));
  expect(await subscription.findByText('새 영상이 추가되면 알림을 받습니다.')).toBeInTheDocument();
  expect(subscription.getByText('구독자 1명')).toBeInTheDocument();
  expect(await screen.findByText('구독되었습니다.')).toBeInTheDocument();
});

test('응답이 오기 전에 구독 상태가 바뀌고, 실패하면 이유를 알리고 되돌린다', async () => {
  server.use(
    http.post('/api/playlists/:playlistId/subscription', async () => {
      await delay(100);
      return HttpResponse.json({message: '이미 구독한 플레이리스트입니다.'}, {status: 409});
    }),
  );
  signInAs('jisu@example.com');
  const user = open('OST와 해석');

  await user.click(await screen.findByRole('button', {name: '구독'}));
  expect(await screen.findByRole('button', {name: '구독 중'})).toBeInTheDocument();
  expect(screen.getByText('구독자 1명')).toBeInTheDocument();

  expect(await screen.findByText('이미 구독한 플레이리스트입니다.')).toBeInTheDocument();
  expect(await screen.findByRole('button', {name: '구독'})).toBeInTheDocument();
  expect(screen.getByText('구독자 0명')).toBeInTheDocument();
});

test('요청과 재조회가 모두 실패해도 누르기 전 값으로 돌아간다', async () => {
  signInAs('jisu@example.com');
  const user = open('OST와 해석');
  await screen.findByRole('button', {name: '구독'});
  const fail = () => HttpResponse.json({message: '잠시 이용할 수 없습니다.'}, {status: 400});
  server.use(
    http.get('/api/playlists/:playlistId', fail),
    http.post('/api/playlists/:playlistId/subscription', fail),
    http.put('/api/playlists/:playlistId/reaction', fail),
  );

  await user.click(screen.getByRole('button', {name: '구독'}));
  await user.click(screen.getByRole('button', {name: '좋아요 1'}));
  await waitFor(() => expect(screen.getAllByText('잠시 이용할 수 없습니다.')).toHaveLength(2));
  expect(await screen.findByRole('button', {name: '구독'})).toBeInTheDocument();
  expect(screen.getByText('구독자 0명')).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '좋아요 1', pressed: false})).toBeInTheDocument();
});

test('빠르게 여러 번 눌러도 앞 요청의 실패가 뒤 변경을 지우지 않는다', async () => {
  signInAs('jisu@example.com');
  const user = open('OST와 해석');
  await screen.findByRole('button', {name: '좋아요 1'});
  let releaseDislike = () => {};
  const dislikeHeld = new Promise<void>(resolve => (releaseDislike = resolve));
  server.use(
    http.get('/api/playlists/:playlistId', () => HttpResponse.json({message: '재조회 실패'}, {status: 400})),
    http.put('/api/playlists/:playlistId/reaction', async ({request}) => {
      const {kind} = (await request.json()) as {kind: string};
      if (kind === 'LIKE') return HttpResponse.json({message: '좋아요 실패'}, {status: 400});
      await dislikeHeld;
      return HttpResponse.json({kind});
    }),
  );

  await user.click(screen.getByRole('button', {name: '좋아요 1'}));
  await user.click(await screen.findByRole('button', {name: '싫어요 1'}));
  await user.click(screen.getByRole('button', {name: '구독'}));
  // 앞의 좋아요가 실패한 뒤에도 아직 보내는 중인 싫어요와 구독은 그대로다
  expect(await screen.findByText('좋아요 실패')).toBeInTheDocument();
  const expectLatest = () => {
    expect(screen.getByRole('button', {name: '좋아요 1', pressed: false})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: '싫어요 2', pressed: true})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: '구독 중'})).toBeInTheDocument();
  };
  expectLatest();

  // 재조회가 실패해도 성공한 변경은 남는다
  releaseDislike();
  expect(await screen.findByText('구독되었습니다.')).toBeInTheDocument();
  expectLatest();
});

test('댓글 수정을 저장하는 동안에는 취소할 수 없다', async () => {
  server.use(http.patch('/api/playlists/:playlistId/comments/:commentId', () => delay('infinite')));
  signInAs('jisu@example.com');
  const user = open('등대 예고편 모음');
  await user.click(await screen.findByRole('button', {name: '내 댓글 수정'}));
  await user.click(screen.getByRole('button', {name: '저장'}));
  expect(screen.getByRole('button', {name: '취소'})).toBeDisabled();
});

test('댓글을 쓰면 최신순 첫 페이지로 돌아가 맨 위에 보인다', async () => {
  signInAs('jisu@example.com');
  const user = open('등대 예고편 모음');
  expect(await screen.findByText('다음 영상도 기다릴게요.')).toBeInTheDocument();
  expect(comments()).toHaveLength(10);

  await user.selectOptions(screen.getByLabelText('정렬'), '오래된순');
  await waitFor(() => expect(comments()[0]).toBe('첫 영상부터 차례로 보기 좋네요.'));
  act(scrollToEnd);
  await waitFor(() => expect(comments()).toHaveLength(12));

  await user.click(screen.getByRole('button', {name: '댓글 작성'}));
  expect(screen.getByRole('alert')).toHaveTextContent('댓글 내용을 입력해 주세요.');
  await user.click(screen.getByLabelText('댓글'));
  await user.paste('새로 쓴 댓글');
  await user.click(screen.getByRole('button', {name: '댓글 작성'}));

  await waitFor(() => expect(comments()[0]).toBe('새로 쓴 댓글'));
  expect(comments()).toHaveLength(10);
  expect(screen.getByLabelText('정렬')).toHaveValue('DESCENDING');
  expect(screen.getByLabelText('댓글')).toHaveValue('');
  expect(screen.getByRole('heading', {name: '댓글 13'})).toBeInTheDocument();
});

test('정렬을 바꿨다가 돌아오면 이어서 불러온 댓글 없이 처음부터 보여준다', async () => {
  signInAs('jisu@example.com');
  const user = open('등대 예고편 모음');
  await waitFor(() => expect(comments()).toHaveLength(10));
  act(scrollToEnd);
  await waitFor(() => expect(comments()).toHaveLength(12));

  await user.selectOptions(screen.getByLabelText('정렬'), '오래된순');
  await waitFor(() => expect(comments()[0]).toBe('첫 영상부터 차례로 보기 좋네요.'));
  await user.selectOptions(screen.getByLabelText('정렬'), '최신순');
  await waitFor(() => expect(comments()[0]).toBe('다음 영상도 기다릴게요.'));
  expect(comments()).toHaveLength(10);
});

test('내 댓글만 고치고 삭제할 수 있다', async () => {
  signInAs('jisu@example.com');
  const user = open('등대 예고편 모음');
  await user.click(await screen.findByRole('button', {name: '내 댓글 수정'}));
  expect(screen.queryByRole('button', {name: /님 댓글/})).not.toBeInTheDocument();

  const input = screen.getByLabelText('댓글 수정');
  await user.clear(input);
  await user.click(input);
  await user.paste('고친 댓글');
  await user.click(screen.getByRole('button', {name: '저장'}));
  await waitFor(() => expect(comments()[0]).toBe('고친 댓글'));

  await user.click(await screen.findByRole('button', {name: '내 댓글 삭제'}));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', {name: '삭제'}));
  await waitFor(() => expect(screen.queryByText('고친 댓글')).not.toBeInTheDocument());
  expect(screen.getByRole('heading', {name: '댓글 11'})).toBeInTheDocument();
});

test('관리자에게는 모든 댓글에 수정과 삭제 버튼이 보인다', async () => {
  signInAs('admin@example.com');
  open('등대 예고편 모음');
  expect(await screen.findByRole('button', {name: '지수님 댓글 수정'})).toBeInTheDocument();
  expect(screen.getAllByRole('button', {name: /님 댓글 삭제$/})).toHaveLength(10);
});

test('댓글이 없을 때와 불러오지 못했을 때를 알려준다', async () => {
  server.use(
    http.get(
      '/api/playlists/:playlistId/comments',
      () => HttpResponse.json({message: '댓글을 불러오지 못했습니다.'}, {status: 400}),
      {once: true},
    ),
  );
  signInAs('jisu@example.com');
  const user = open('OST와 해석');
  expect(await screen.findByText('댓글을 불러오지 못했습니다.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '다시 시도'}));
  expect(await screen.findByText('첫 댓글을 남겨 보세요.')).toBeInTheDocument();
});
