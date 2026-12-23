import {screen} from '@testing-library/react';
import {http} from 'msw';
import {beforeEach, expect, test} from 'vitest';
import {db} from '@/mocks/db';
import {fail} from '@/mocks/respond';
import {useAuthStore} from '@/stores/authStore';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

beforeEach(() => useAuthStore.getState().clearSession());

async function requestPassword(email: string) {
  const user = renderApp('/reset-password');
  await user.type(screen.getByLabelText('이메일'), email);
  await user.click(screen.getByRole('button', {name: '비밀번호 초기화'}));
  return user;
}

async function signInWithTemporaryPassword() {
  const user = await requestPassword('jisu@example.com');
  await user.type(await screen.findByLabelText('임시 비밀번호'), 'temp-1234');
  await user.click(screen.getByRole('button', {name: '임시 비밀번호로 로그인'}));
  await screen.findByRole('heading', {name: '새 비밀번호를 정해 주세요'});
  return user;
}

const savedPassword = () => db.users.find(({email}) => email === 'jisu@example.com')!.password;

test('임시 비밀번호로 로그인하고 새 비밀번호를 정한다', async () => {
  const user = await signInWithTemporaryPassword();

  await user.type(screen.getByLabelText('새 비밀번호'), 'newpass12');
  await user.type(screen.getByLabelText('새 비밀번호 확인'), 'newpass13');
  await user.click(screen.getByRole('button', {name: '비밀번호 변경'}));
  expect(screen.getByRole('alert')).toHaveTextContent('비밀번호가 일치하지 않습니다');

  await user.clear(screen.getByLabelText('새 비밀번호 확인'));
  await user.type(screen.getByLabelText('새 비밀번호 확인'), 'newpass12');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '비밀번호 변경'}));
  expect(await screen.findByRole('heading', {name: '콘텐츠 같이 보기'})).toBeInTheDocument();
  expect(savedPassword()).toBe('newpass12');
});

test('나중에 하기를 누르면 임시 비밀번호가 그대로 비밀번호가 된다', async () => {
  const user = await signInWithTemporaryPassword();
  await user.click(screen.getByRole('button', {name: '나중에 하기'}));

  expect(await screen.findByRole('heading', {name: '콘텐츠 같이 보기'})).toBeInTheDocument();
  expect(savedPassword()).toBe('temp-1234');
});

test('가입하지 않은 이메일이어도 같은 안내를 보여주고, 틀린 임시 비밀번호는 거절한다', async () => {
  const user = await requestPassword('nobody@example.com');
  expect(await screen.findByText(/가입된 이메일이면 임시 비밀번호를 보냈습니다/)).toBeInTheDocument();
  expect(screen.getByRole('button', {name: /임시 비밀번호 다시 받기 \([23]:\d\d 뒤 가능\)/})).toBeDisabled();

  await user.type(screen.getByLabelText('임시 비밀번호'), 'temp-1234');
  await user.click(screen.getByRole('button', {name: '임시 비밀번호로 로그인'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('임시 비밀번호가 맞지 않거나 3분이 지났습니다');
});

test('180초 안에 다시 요청하면 남은 시간을 보여준다', async () => {
  db.passwordResets.push({email: 'jisu@example.com', password: 'temp-1234', endsAt: Date.now() + 90_000});
  const user = await requestPassword('jisu@example.com');
  expect(await screen.findByRole('alert')).toHaveTextContent(/1:(30|2\d) 뒤에 다시 요청해 주세요/);

  // 같은 이메일은 기다리는 동안 다시 요청할 수 없다
  expect(screen.getByRole('button', {name: '비밀번호 초기화'})).toBeDisabled();

  // 제한은 이메일마다 따로다
  await user.type(screen.getByLabelText('이메일'), 'x');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', {name: '비밀번호 초기화'}));
  expect(await screen.findByLabelText('임시 비밀번호')).toBeInTheDocument();
});

test('기다리는 동안 다른 이메일 요청이 실패해도 먼저 요청한 이메일은 계속 막는다', async () => {
  db.passwordResets.push({email: 'jisu@example.com', password: 'temp-1234', endsAt: Date.now() + 90_000});
  const user = await requestPassword('jisu@example.com');
  await screen.findByRole('alert');

  server.use(http.post('/api/auth/reset-password', () => fail(500, 'MoplException', '서버 오류가 발생했습니다.')));
  const email = screen.getByLabelText('이메일');
  await user.clear(email);
  await user.type(email, 'minji@example.com');
  await user.click(screen.getByRole('button', {name: '비밀번호 초기화'}));
  expect(await screen.findByText('서버 오류가 발생했습니다.')).toBeInTheDocument();

  await user.clear(email);
  await user.type(email, 'jisu@example.com');
  expect(screen.getByRole('alert')).toHaveTextContent('뒤에 다시 요청해 주세요');
  expect(screen.getByRole('button', {name: '비밀번호 초기화'})).toBeDisabled();
});

test('새 비밀번호 입력이 잘못되면 이전 서버 오류를 지운다', async () => {
  server.use(http.patch('/api/users/:userId/password', () => fail(500, 'MoplException', '서버 오류가 발생했습니다.')));
  signInAs('jisu@example.com');
  const user = renderApp('/change-password');
  await user.type(screen.getByLabelText('새 비밀번호'), 'newpass12');
  await user.type(screen.getByLabelText('새 비밀번호 확인'), 'newpass12');
  await user.click(screen.getByRole('button', {name: '비밀번호 변경'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('서버 오류가 발생했습니다.');

  await user.type(screen.getByLabelText('새 비밀번호 확인'), '3');
  await user.click(screen.getByRole('button', {name: '비밀번호 변경'}));
  expect(screen.getByRole('alert')).toHaveTextContent('비밀번호가 일치하지 않습니다');
});

test('임시 비밀번호로 로그인하지 않았으면 임시 비밀번호 안내를 보여주지 않는다', () => {
  signInAs('jisu@example.com');
  renderApp('/change-password');
  expect(screen.getByRole('heading', {name: '새 비밀번호를 정해 주세요'})).toBeInTheDocument();
  expect(screen.queryByText(/임시 비밀번호로 로그인했습니다/)).not.toBeInTheDocument();
});

test('두 단계 모두 칸을 고치면 입력 오류가 사라진다', async () => {
  const user = await requestPassword('jisu');
  expect(screen.getByRole('alert')).toHaveTextContent('올바른 이메일 형식이 아닙니다');
  await user.type(screen.getByLabelText('이메일'), '@example.com');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '비밀번호 초기화'}));
  const password = await screen.findByLabelText('임시 비밀번호');
  await user.click(screen.getByRole('button', {name: '임시 비밀번호로 로그인'}));
  expect(screen.getByRole('alert')).toHaveTextContent('임시 비밀번호를 입력해주세요');
  await user.type(password, 't');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
