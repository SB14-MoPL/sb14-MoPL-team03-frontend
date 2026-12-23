import {http, HttpResponse} from 'msw';
import type {JwtDto} from '@/apis/types';
import {toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {fail, unauthorized} from '../respond';
import {leaveOnSignOut} from '../roomActions';
import type {MockUser} from '../seed';

function startSession(user: MockUser) {
  const accessToken = crypto.randomUUID();
  db.session = {userId: user.id, accessToken};
  saveDb();
  return HttpResponse.json<JwtDto>({userDto: toUserDto(user), accessToken, temporaryPasswordUsed: false});
}

export const authHandlers = [
  http.get(
    '/api/auth/csrf-token',
    () => new HttpResponse(null, {status: 204, headers: {'Set-Cookie': `XSRF-TOKEN=${crypto.randomUUID()}; Path=/`}}),
  ),

  http.post('/api/auth/sign-in', async ({request}) => {
    const form = new URLSearchParams(await request.text());
    const user = db.users.find(({email}) => email === form.get('username')?.toLowerCase());
    if (!user || user.password !== form.get('password')) {
      return fail(401, 'BadCredentialsException', '이메일 또는 비밀번호가 올바르지 않습니다.');
    }
    return startSession(user);
  }),

  http.post('/api/auth/refresh', () => {
    const user = db.users.find(({id}) => id === db.session?.userId);
    return user ? startSession(user) : unauthorized();
  }),

  http.post('/api/auth/sign-out', () => {
    if (db.session) leaveOnSignOut(db.session.userId);
    db.session = null;
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),
];
