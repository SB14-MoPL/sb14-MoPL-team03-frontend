import {fireEvent, screen, waitFor, within} from '@testing-library/react';
import {http, HttpResponse} from 'msw';
import {beforeEach, expect, test, vi} from 'vitest';
import {toUserDto} from '@/mocks/convert';
import {db} from '@/mocks/db';
import {useAuthStore} from '@/stores/authStore';
import {renderApp, signInAs} from '@/test/renderApp';
import {scrollToEnd, server} from '@/test/setup';

const findUser = (name: string) => db.users.find(user => user.name === name)!;
const profilePath = (name: string) => `/profiles/${findUser(name).id}`;

beforeEach(() => signInAs('jisu@example.com'));

test('리뷰 작성자를 눌러 팔로우하면 팝업과 프로필에 똑같이 보인다', async () => {
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  await user.click(await screen.findByRole('button', {name: '서연 프로필'}));

  const popup = await screen.findByRole('dialog', {name: '서연'});
  await user.click(await within(popup).findByRole('button', {name: '팔로우'}));
  expect(await within(popup).findByRole('button', {name: '팔로잉'})).toBeInTheDocument();
  expect(popup).toHaveTextContent('팔로워 1 ∙ 팔로우 1');
  expect(within(popup).getByRole('link', {name: '밤의 등대'})).toBeInTheDocument();

  await user.click(within(popup).getByRole('button', {name: '프로필 보기'}));
  expect(await screen.findByRole('heading', {name: '서연', level: 1})).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '팔로잉'}));
  expect(await screen.findByRole('button', {name: '팔로우'})).toBeInTheDocument();
  expect(screen.getByRole('region', {name: '회원 정보'})).toHaveTextContent('팔로워 0');
  expect(db.follows.some(({followeeId}) => followeeId === findUser('서연').id)).toBe(false);
});

test('Esc를 누르면 팝업만 닫히고 리뷰 창은 남는다', async () => {
  const user = renderApp(`/contents/${db.contents[0]!.id}`);
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  await user.click(await screen.findByRole('button', {name: '서연 프로필'}));
  await screen.findByRole('dialog', {name: '서연'});
  await user.keyboard('{Escape}');

  expect(screen.queryByRole('dialog', {name: '서연'})).not.toBeInTheDocument();
  expect(screen.getByRole('dialog', {name: '리뷰 9'})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '서연 프로필'})).toHaveFocus();
});

test('팝업에서 시청 중인 다른 작품으로 가면 리뷰 창이 닫힌다', async () => {
  const user = renderApp(`/contents/${db.contents[3]!.id}`); // 도윤이 리뷰를 쓴 작품
  await user.click(await screen.findByRole('button', {name: /리뷰 보기/}));
  await user.click(await screen.findByRole('button', {name: '도윤 프로필'}));
  await user.click(await screen.findByRole('link', {name: '새벽 주방'}));

  expect(await screen.findByRole('heading', {name: '새벽 주방', level: 1})).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('팔로우에 실패하면 이유를 알리고 지금 상태를 다시 불러온다', async () => {
  const user = renderApp(profilePath('서연'));
  const button = await screen.findByRole('button', {name: '팔로우'});
  db.follows.push({id: crypto.randomUUID(), followerId: findUser('지수').id, followeeId: findUser('서연').id});
  await user.click(button);

  expect(await screen.findByText('이미 팔로우한 회원입니다.')).toBeInTheDocument();
  expect(await screen.findByRole('button', {name: '팔로잉'})).toBeInTheDocument();
});

test('만든 플레이리스트와 구독 중인 플레이리스트를 탭으로 나눠 보여준다', async () => {
  const user = renderApp(profilePath('민지'));
  expect(await screen.findByRole('button', {name: '플레이리스트 7'})).toBeInTheDocument();
  expect(within(screen.getByRole('region', {name: '플레이리스트'})).getAllByRole('listitem')).toHaveLength(5);
  scrollToEnd();
  expect(await screen.findByRole('link', {name: '마라톤 준비 운동'})).toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '구독 중인 플레이리스트 1'}));
  expect(screen.getByRole('link', {name: '1화 하이라이트'})).toBeInTheDocument();
  expect(within(screen.getByRole('region', {name: '구독 중인 플레이리스트'})).getAllByRole('listitem')).toHaveLength(1);
});

test('플레이리스트가 없으면 빈 상태를, 불러오지 못하면 오류를 보여준다', async () => {
  server.use(
    http.get('/api/users/:userId/playlists', ({request}) =>
      request.url.includes('SUBSCRIBED') ? new HttpResponse(null, {status: 400}) : undefined,
    ),
  );
  const user = renderApp(profilePath('운영자'));
  expect(await screen.findByText('플레이리스트가 없습니다.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '구독 중인 플레이리스트'}));
  expect(await screen.findByRole('button', {name: '다시 시도'})).toBeInTheDocument();
});

test('없는 회원이면 오류를 보여준다', async () => {
  renderApp('/profiles/unknown');
  expect(await screen.findByRole('alert')).toHaveTextContent('요청한 리소스를 찾을 수 없습니다.');
});

test('다른 회원의 프로필에는 이메일과 수정 버튼이 없고 메시지를 보낼 수 있다', async () => {
  const user = renderApp(profilePath('민지'));
  await screen.findByRole('heading', {name: '민지'});
  expect(screen.queryByText(/minji@example.com/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', {name: '수정'})).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '메시지 보내기'}));
  expect(await screen.findByRole('heading', {name: '메시지'})).toBeInTheDocument();
});

test('내 프로필에서 이름과 사진을 바꾼다', async () => {
  // jsdom에서는 파일이 든 multipart를 formData()로 읽지 못해, 보낸 본문을 글자로 확인한다.
  let body = '';
  server.use(
    http.patch('/api/users/:userId', async ({request}) => {
      body = await request.text();
      const me = findUser('지수');
      Object.assign(me, {name: '지수리', profileImageUrl: '/me.png'});
      return HttpResponse.json(toUserDto(me));
    }),
  );
  Object.assign(URL, {createObjectURL: vi.fn(() => 'blob:preview'), revokeObjectURL: vi.fn()});
  const user = renderApp(profilePath('지수'));
  await user.click(await screen.findByRole('button', {name: '수정'}));
  expect(screen.queryByRole('button', {name: '팔로우'})).not.toBeInTheDocument();

  const nameInput = screen.getByLabelText('이름');
  await user.clear(nameInput);
  await user.type(nameInput, '리');
  await user.click(screen.getByRole('button', {name: '저장'}));
  expect(screen.getByRole('alert')).toHaveTextContent('이름은 최소 2자 이상이어야 합니다');

  await user.clear(nameInput);
  await user.type(nameInput, '지수리');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.upload(screen.getByLabelText('프로필 사진'), new File(['photo'], 'me.png', {type: 'image/png'}));
  await user.click(screen.getByRole('button', {name: '저장'}));

  expect(await screen.findByRole('heading', {name: '지수리', level: 1})).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(useAuthStore.getState().user).toMatchObject({name: '지수리', profileImageUrl: '/me.png'});
  expect(body).toMatch(/name="request"[^\r\n]*\r\nContent-Type: application\/json\r\n\r\n\{"name":"지수리"\}/);
  expect(body).toMatch(/name="image"; filename="me.png"\r\nContent-Type: image\/png/);
});

test('프로필을 저장하는 동안에는 창을 닫을 수 없고, 끝나면 결과를 알리고 닫는다', async () => {
  let finishSaving = () => {};
  const saving = new Promise<void>(resolve => (finishSaving = resolve));
  server.use(
    http.patch('/api/users/:userId', async () => {
      await saving;
      return HttpResponse.json(toUserDto(findUser('지수')));
    }),
  );
  const user = renderApp(profilePath('지수'));
  await user.click(await screen.findByRole('button', {name: '수정'}));
  await user.type(screen.getByLabelText('이름'), '리');
  await user.click(screen.getByRole('button', {name: '저장'}));

  await user.keyboard('{Escape}');
  expect(screen.getByRole('dialog', {name: '프로필 수정'})).toBeInTheDocument();
  // 바깥 클릭. 창이 열려 있는 동안 body는 pointer-events가 꺼져 있어 이벤트를 직접 보낸다.
  fireEvent.pointerDown(document.body);
  fireEvent.click(document.body);
  expect(screen.getByRole('dialog', {name: '프로필 수정'})).toBeInTheDocument();
  expect(screen.getByRole('button', {name: '취소'})).toBeDisabled();

  finishSaving();
  expect(await screen.findByText('프로필이 업데이트되었습니다')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('저장에 실패한 뒤 이름을 잘못 입력하면 이전 서버 오류는 지운다', async () => {
  server.use(
    http.patch('/api/users/:userId', () =>
      HttpResponse.json({exceptionName: 'MoplException', message: '저장하지 못했습니다.', details: {}}, {status: 400}),
    ),
  );
  const user = renderApp(profilePath('지수'));
  await user.click(await screen.findByRole('button', {name: '수정'}));
  const nameInput = screen.getByLabelText('이름');
  await user.type(nameInput, '리');
  await user.click(screen.getByRole('button', {name: '저장'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('저장하지 못했습니다.');

  await user.clear(nameInput);
  await user.click(screen.getByRole('button', {name: '저장'}));
  expect(await screen.findByText('이름은 최소 2자 이상이어야 합니다')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('저장하지 못했습니다.')).not.toBeInTheDocument());
});

test.each([
  ['플레이리스트 카드', () => '/playlists', '민지'],
  ['플레이리스트 상세', () => `/playlists/${db.playlists[0]!.id}`, '민지'],
  ['댓글', () => `/playlists/${db.playlists[0]!.id}`, '도윤'],
  ['메시지 상대', () => `/conversations/${db.conversations[0]!.id}`, '민지'],
])('%s의 이름을 누르면 화면을 옮기지 않고 프로필 팝업을 연다', async (_place, getPath, name) => {
  const user = renderApp(getPath());
  await user.click((await screen.findAllByRole('button', {name: `${name} 프로필`}))[0]!);
  expect(await screen.findByRole('dialog', {name})).toBeInTheDocument();
  expect(user.router.state.location.pathname).toBe(getPath());
});

test('사용자 관리의 이름을 누르면 프로필 팝업을 연다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/admin/users');
  await user.click(await screen.findByRole('button', {name: '민지 프로필'}));
  expect(await screen.findByRole('dialog', {name: '민지'})).toBeInTheDocument();
});
