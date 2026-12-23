import {screen, waitFor} from '@testing-library/react';
import {beforeEach, expect, test} from 'vitest';
import {useAuthStore} from '@/stores/authStore';
import {renderApp} from '@/test/renderApp';

beforeEach(() => useAuthStore.getState().clearSession());

test('로그인에 성공하면 콘텐츠 목록으로 간다', async () => {
  const user = renderApp('/contents'); // 로그인 전이라 로그인 화면이 열린다

  await user.type(screen.getByLabelText('이메일'), 'jisu@example.com');
  await user.type(screen.getByLabelText('비밀번호'), 'password123');
  await user.click(screen.getByRole('button', {name: '로그인'}));

  expect(await screen.findByRole('heading', {name: '콘텐츠 같이 보기'})).toBeInTheDocument();
});

test('비밀번호가 틀리면 서버의 오류 문구를 보여주고 화면에 남는다', async () => {
  const user = renderApp('/sign-in');

  await user.type(screen.getByLabelText('이메일'), 'jisu@example.com');
  await user.type(screen.getByLabelText('비밀번호'), 'wrong-password');
  await user.click(screen.getByRole('button', {name: '로그인'}));

  expect(await screen.findByRole('alert')).toHaveTextContent('이메일 또는 비밀번호가 올바르지 않습니다.');
  expect(screen.getByRole('button', {name: '로그인'})).toBeInTheDocument();
});

test('칸을 고치면 입력 오류가 사라지고, 이전 서버 오류가 다시 보이지 않는다', async () => {
  const user = renderApp('/sign-in');
  await user.type(screen.getByLabelText('이메일'), 'jisu@example.com');
  await user.type(screen.getByLabelText('비밀번호'), 'wrong-password');
  await user.click(screen.getByRole('button', {name: '로그인'}));
  await screen.findByText('이메일 또는 비밀번호가 올바르지 않습니다.');

  await user.clear(screen.getByLabelText('비밀번호'));
  await user.click(screen.getByRole('button', {name: '로그인'}));
  expect(screen.getByRole('alert')).toHaveTextContent('비밀번호를 입력해주세요');
  await user.type(screen.getByLabelText('비밀번호'), 'p');
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
});
