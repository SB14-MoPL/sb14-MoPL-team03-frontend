import {http, HttpResponse} from 'msw';
import type {UserCreateRequest} from '@/apis/types';
import {toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {fail} from '../respond';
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
];
