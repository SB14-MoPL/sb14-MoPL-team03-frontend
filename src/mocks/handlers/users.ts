import {http, HttpResponse} from 'msw';
import type {ChangePasswordRequest, UserCreateRequest} from '@/apis/types';
import {toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {fail, findRequester, forbidden, unauthorized} from '../respond';
import type {MockUser} from '../seed';

export const userHandlers = [
  http.post('/api/users', async ({request}) => {
    const {email, name, password} = (await request.json()) as UserCreateRequest;
    if (db.users.some(user => user.email === email.toLowerCase())) {
      return fail(409, 'MoplException', '이미 가입한 이메일입니다.');
    }
    const user: MockUser = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      email: email.toLowerCase(),
      name,
      profileImageUrl: null,
      role: 'USER',
      locked: false,
      password,
    };
    db.users.push(user);
    saveDb();
    return HttpResponse.json(toUserDto(user), {status: 201});
  }),

  http.patch('/api/users/:userId/password', async ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    if (requester.id !== params.userId) return forbidden();
    const {password} = (await request.json()) as ChangePasswordRequest;
    if (password.length < 8 || password.length > 64) {
      return fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.', {
        password: '비밀번호는 8자 이상 64자 이하여야 합니다.',
      });
    }
    requester.password = password;
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),
];
