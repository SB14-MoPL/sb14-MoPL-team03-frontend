import {http, HttpResponse} from 'msw';
import type {
  ChangePasswordRequest,
  CursorResponseUserDto,
  UserCreateRequest,
  UserLockUpdateRequest,
  UserRoleUpdateRequest,
} from '@/apis/types';
import {toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {notify} from '../notify';
import {inAllTabs} from '../realtime/tabs';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import {leaveRoom} from '../roomActions';
import type {MockUser} from '../seed';

/** 관리자가 다른 회원을 바꾸는 요청인지 확인하고 대상을 찾는다. 자기 자신은 바꿀 수 없다. */
function findTarget(request: Request, userId: unknown) {
  const requester = findRequester(request);
  if (!requester) return {error: unauthorized()};
  if (requester.role !== 'ADMIN' || requester.id === userId) return {error: forbidden()};
  const target = db.users.find(({id}) => id === userId);
  return target ? {target} : {error: notFound()};
}

/** 잠그거나 권한을 바꾼 회원은 로그인이 풀리고 방에서도 나간다. 다른 탭에 로그인해 있을 수 있다. */
const changeUser = inAllTabs('change-user', ({userId, ...change}: Partial<MockUser> & {userId: string}) => {
  const user = db.users.find(({id}) => id === userId);
  if (user) Object.assign(user, change);
  if (db.session?.userId === userId) db.session = null;
  saveDb();
});

export const userHandlers = [
  http.get('/api/users', ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    if (requester.role !== 'ADMIN') return forbidden();
    const url = new URL(request.url);
    const keyword = url.searchParams.get('keywordLike')?.toLowerCase() ?? '';
    const users = db.users
      .filter(({name, email}) => [name, email].some(value => value.toLowerCase().includes(keyword)))
      .map(toUserDto);
    return HttpResponse.json<CursorResponseUserDto>(paginate(users, url, user => user.createdAt));
  }),

  http.patch('/api/users/:userId/role', async ({request, params}) => {
    const {target, error} = findTarget(request, params.userId);
    if (error) return error;
    const {role} = (await request.json()) as UserRoleUpdateRequest;
    leaveRoom(target.id, 'HOST_ROLE_CHANGED');
    changeUser({userId: target.id, role});
    notify({userId: target.id, kind: 'ROLE', title: '권한 변경', content: `이제 ${role} 권한입니다.`});
    return new HttpResponse(null, {status: 204});
  }),

  http.patch('/api/users/:userId/locked', async ({request, params}) => {
    const {target, error} = findTarget(request, params.userId);
    if (error) return error;
    const {locked} = (await request.json()) as UserLockUpdateRequest;
    if (locked) leaveRoom(target.id, 'HOST_LOCKED');
    changeUser({userId: target.id, locked});
    return new HttpResponse(null, {status: 204});
  }),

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
