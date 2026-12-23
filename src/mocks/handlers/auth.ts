import {http, HttpResponse} from 'msw';
import type {JwtDto, ResetPasswordRequest, ResetResult} from '@/apis/types';
import {toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {fail, unauthorized} from '../respond';
import {leaveRoom} from '../roomActions';
import type {MockUser} from '../seed';

/** 메일을 보내지 않으므로 임시 비밀번호는 늘 이 값이다. */
const TEMPORARY_PASSWORD = 'temp-1234';
const RESET_SECONDS = 180;

function startSession(user: MockUser, temporaryPasswordUsed = false) {
  if (user.locked) return fail(403, 'LockedException', '잠긴 계정입니다. 관리자에게 문의해 주세요.');
  const accessToken = crypto.randomUUID();
  db.session = {userId: user.id, accessToken};
  saveDb();
  return HttpResponse.json<JwtDto>({userDto: toUserDto(user), accessToken, temporaryPasswordUsed});
}

export const authHandlers = [
  http.get(
    '/api/auth/csrf-token',
    () => new HttpResponse(null, {status: 204, headers: {'Set-Cookie': `XSRF-TOKEN=${crypto.randomUUID()}; Path=/`}}),
  ),

  http.post('/api/auth/sign-in', async ({request}) => {
    const form = new URLSearchParams(await request.text());
    const user = db.users.find(({email}) => email === form.get('username')?.toLowerCase());
    const password = form.get('password');
    const reset = db.passwordResets.find(({email, endsAt}) => email === user?.email && endsAt > Date.now());
    if (user && !user.locked && reset?.password === password) {
      // 로그인한 순간 임시 비밀번호가 새 비밀번호가 된다.
      user.password = reset.password;
      reset.password = '';
      return startSession(user, true);
    }
    if (!user || user.password !== password) {
      return fail(401, 'BadCredentialsException', '이메일 또는 비밀번호가 올바르지 않습니다.');
    }
    return startSession(user);
  }),

  // 가입하지 않은 이메일이어도 응답과 재요청 제한이 같다.
  http.post('/api/auth/reset-password', async ({request}) => {
    const email = ((await request.json()) as ResetPasswordRequest).email.toLowerCase();
    const previous = db.passwordResets.find(reset => reset.email === email);
    if (previous && previous.endsAt > Date.now()) {
      const response = fail(429, 'MoplException', '임시 비밀번호는 3분에 한 번만 요청할 수 있습니다.');
      response.headers.set('Retry-After', String(Math.ceil((previous.endsAt - Date.now()) / 1000)));
      return response;
    }
    db.passwordResets = db.passwordResets.filter(reset => reset !== previous);
    db.passwordResets.push({email, password: TEMPORARY_PASSWORD, endsAt: Date.now() + RESET_SECONDS * 1000});
    saveDb();
    return HttpResponse.json<ResetResult>(
      {message: '가입된 이메일이면 임시 비밀번호를 보냈습니다.', retryAfterSeconds: RESET_SECONDS},
      {status: 202},
    );
  }),

  http.post('/api/auth/refresh', () => {
    const user = db.users.find(({id}) => id === db.session?.userId);
    return user ? startSession(user) : unauthorized();
  }),

  http.post('/api/auth/sign-out', () => {
    if (db.session) leaveRoom(db.session.userId, 'HOST_SIGNED_OUT');
    db.session = null;
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),
];
