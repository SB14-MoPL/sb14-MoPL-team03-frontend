import {screen} from '@testing-library/react';
import {beforeEach, expect, test} from 'vitest';
import {useAuthStore} from '@/stores/authStore';
import {renderApp} from '@/test/renderApp';

beforeEach(() => useAuthStore.getState().clearSession());

test('서버 오류를 받은 뒤 잘못 입력하면 입력 오류만 보인다', async () => {
  const user = renderApp('/sign-up');
  await user.type(await screen.findByLabelText('이메일'), 'jisu@example.com');
  await user.type(screen.getByLabelText(/이름/), '지수');
  await user.type(screen.getByLabelText('비밀번호'), 'password123');
  await user.type(screen.getByLabelText('비밀번호 확인'), 'password123');
  await user.click(screen.getByRole('button', {name: '가입하기'}));
  expect(await screen.findByText('이미 가입한 이메일입니다.')).toBeInTheDocument();

  await user.type(screen.getByLabelText('비밀번호 확인'), '4');
  await user.click(screen.getByRole('button', {name: '가입하기'}));
  expect(await screen.findByText('비밀번호가 일치하지 않습니다')).toBeInTheDocument();
  expect(screen.queryByText('이미 가입한 이메일입니다.')).not.toBeInTheDocument();
});

test('칸을 고치면 그 칸의 입력 오류만 사라진다', async () => {
  const user = renderApp('/sign-up');
  await user.type(await screen.findByLabelText('비밀번호'), 'short');
  await user.click(screen.getByRole('button', {name: '가입하기'}));
  expect(screen.getByText('올바른 이메일 형식이 아닙니다')).toBeInTheDocument();
  expect(screen.getByText('비밀번호가 일치하지 않습니다')).toBeInTheDocument();

  await user.type(screen.getByLabelText('비밀번호'), '123');
  expect(screen.queryByText('비밀번호는 최소 8자 이상이어야 합니다')).not.toBeInTheDocument();
  expect(screen.queryByText('비밀번호가 일치하지 않습니다')).not.toBeInTheDocument();
  expect(screen.getByText('올바른 이메일 형식이 아닙니다')).toBeInTheDocument();

  await user.type(screen.getByLabelText('이메일'), 'a');
  expect(screen.queryByText('올바른 이메일 형식이 아닙니다')).not.toBeInTheDocument();
  expect(screen.getByText('이름은 최소 2자 이상이어야 합니다')).toBeInTheDocument();
});
