import {http, HttpResponse} from 'msw';
import type {FollowDto, FollowRequest} from '@/apis/types';
import {db, saveDb} from '../db';
import {notify} from '../notify';
import {inAllTabs} from '../realtime/tabs';
import {fail, findRequester, forbidden, notFound, unauthorized} from '../respond';

// 방을 만들거나 플레이리스트를 만든 탭이 팔로워를 알 수 있게 모든 탭에서 바꾼다.
const addFollow = inAllTabs('follow', (follow: FollowDto) => {
  db.follows.push(follow);
  saveDb();
});
const removeFollow = inAllTabs('unfollow', (followId: string) => {
  db.follows = db.follows.filter(({id}) => id !== followId);
  saveDb();
});

export const followHandlers = [
  http.post('/api/follows', async ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {followeeId} = (await request.json()) as FollowRequest;
    if (followeeId === requester.id) return fail(400, 'MoplException', '자기 자신은 팔로우할 수 없습니다.');
    if (!db.users.some(({id}) => id === followeeId)) return notFound();
    if (db.follows.some(follow => follow.followerId === requester.id && follow.followeeId === followeeId)) {
      return fail(409, 'MoplException', '이미 팔로우한 회원입니다.');
    }
    const follow: FollowDto = {id: crypto.randomUUID(), followerId: requester.id, followeeId};
    addFollow(follow);
    notify({userId: followeeId, kind: 'FOLLOW', title: '새 팔로워', content: `${requester.name}님이 팔로우했습니다.`});
    return HttpResponse.json(follow, {status: 201});
  }),

  http.delete('/api/follows/:followId', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const follow = db.follows.find(({id}) => id === params.followId);
    if (!follow) return notFound();
    if (follow.followerId !== requester.id) return forbidden();
    removeFollow(follow.id);
    return new HttpResponse(null, {status: 204});
  }),
];
