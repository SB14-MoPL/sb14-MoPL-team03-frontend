import {screen, waitFor, within} from '@testing-library/react';
import {http} from 'msw';
import {expect, test} from 'vitest';
import {forbidden} from '@/mocks/respond';
import {renderApp, signInAs} from '@/test/renderApp';
import {server} from '@/test/setup';

test('관리자가 아니면 콘텐츠 목록으로 보낸다', async () => {
  signInAs('jisu@example.com');
  renderApp('/admin/users');
  expect(await screen.findByRole('heading', {name: '콘텐츠 같이 보기'})).toBeInTheDocument();
  expect(screen.queryByRole('heading', {name: '사용자 관리'})).not.toBeInTheDocument();
});

test('이름과 이메일로 검색한다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/admin/users');
  await screen.findByText('jisu@example.com');
  const names = () =>
    screen
      .getAllByRole('row')
      .slice(1)
      .map(row => within(row).getAllByRole('cell')[0]!.textContent);
  const search = screen.getByLabelText('Name, Email,etc...');

  await user.type(search, '민지');
  await waitFor(() => expect(names()).toEqual(['민지']));

  await user.clear(search);
  await user.type(search, 'JISU@');
  await waitFor(() => expect(names()).toEqual(['지수']));

  await user.type(search, '없는 회원');
  expect(await screen.findByText('사용자가 없습니다')).toBeInTheDocument();
});

test('확인한 뒤 계정을 잠그고 권한을 바꾸면 목록에 바로 보인다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/admin/users');

  // 취소하면 바뀌지 않는다
  await user.click(await screen.findByRole('button', {name: '민지 계정 잠금'}));
  await user.click(screen.getByRole('button', {name: '취소'}));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', {name: '민지 계정 잠금'}));
  await user.click(within(screen.getByRole('dialog', {name: '계정 잠금'})).getByRole('button', {name: '잠금'}));
  expect(await screen.findByRole('button', {name: '민지 계정 해제'})).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  await user.click(screen.getByRole('switch', {name: '민지 관리자 권한'}));
  expect(screen.getByRole('dialog')).toHaveTextContent('민지님의 권한을 ADMIN으로 변경하시겠습니까?');
  await user.click(screen.getByRole('button', {name: '변경'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('switch', {name: '민지 관리자 권한'})).toBeChecked();
});

test('자기 자신의 잠금과 권한은 바꿀 수 없다', async () => {
  signInAs('admin@example.com');
  renderApp('/admin/users');
  expect(await screen.findByRole('button', {name: '운영자 계정 잠금'})).toBeDisabled();
  expect(screen.getByRole('switch', {name: '운영자 관리자 권한'})).toBeDisabled();
});

test('목록을 불러오지 못하면 오류와 다시 시도 버튼을 보여준다', async () => {
  server.use(http.get('/api/users', () => forbidden(), {once: true}));
  signInAs('admin@example.com');
  const user = renderApp('/admin/users');
  expect(await screen.findByRole('alert')).toHaveTextContent('접근 권한이 없습니다.');
  await user.click(screen.getByRole('button', {name: '다시 시도'}));
  expect(await screen.findByText('jisu@example.com')).toBeInTheDocument();
});

test('바꾼 뒤 목록을 다시 불러오지 못해도 바뀐 값을 보여준다', async () => {
  signInAs('admin@example.com');
  const user = renderApp('/admin/users');
  await screen.findByText('minji@example.com');
  server.use(http.get('/api/users', () => forbidden()));

  await user.click(screen.getByRole('button', {name: '민지 계정 잠금'}));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', {name: '잠금'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('button', {name: '민지 계정 해제'})).toBeInTheDocument();

  await user.click(screen.getByRole('switch', {name: '민지 관리자 권한'}));
  await user.click(screen.getByRole('button', {name: '변경'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('switch', {name: '민지 관리자 권한'})).toBeChecked();
  expect(screen.getByRole('switch', {name: '지수 관리자 권한'})).not.toBeChecked();
});
