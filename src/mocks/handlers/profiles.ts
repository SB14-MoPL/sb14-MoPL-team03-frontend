import {http, HttpResponse} from 'msw';
import type {CursorResponsePlaylistCard, UserProfileDto, UserUpdateRequest} from '@/apis/types';
import {toContentDto, toPlaylistCardDto, toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import {findWatching, toUserSummary} from '../rooms';
import type {MockUser} from '../seed';

/** 회원이 만들거나 구독한 플레이리스트 */
const findPlaylists = (userId: string, relation: string | null) =>
  db.playlists.filter(({ownerId, subscriberIds}) =>
    relation === 'SUBSCRIBED' ? subscriberIds.includes(userId) : ownerId === userId,
  );

function toWatchingSession(user: MockUser): UserProfileDto['watching'] {
  const found = findWatching(user.id);
  const mockContent = found && db.contents.find(({id}) => id === found.room.room.contentId);
  if (!mockContent) return null;
  const {id, type, title, description, thumbnailUrl, tags, averageRating, reviewCount} = toContentDto(mockContent);
  return {
    id: found.member.membershipId,
    createdAt: found.member.joinedAt,
    watcher: toUserSummary(user),
    content: {id, type, title, description, thumbnailUrl, tags, averageRating, reviewCount},
    roomId: found.room.room.id,
  };
}

function toUserProfileDto(user: MockUser, requester: MockUser): UserProfileDto {
  const {id, createdAt, name, profileImageUrl, role, locked} = user;
  return {
    id,
    createdAt,
    name,
    profileImageUrl,
    role,
    locked,
    followerCount: db.follows.filter(follow => follow.followeeId === id).length,
    followingCount: db.follows.filter(follow => follow.followerId === id).length,
    playlistCount: findPlaylists(id, 'OWNED').length,
    myFollowId: db.follows.find(follow => follow.followerId === requester.id && follow.followeeId === id)?.id ?? null,
    watching: toWatchingSession(user),
  };
}

/** 새로고침해도 남도록 올린 사진을 data URL로 바꾼다. */
async function toDataUrl(image: File) {
  const bytes = new Uint8Array(await image.arrayBuffer());
  return `data:${image.type};base64,${btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''))}`;
}

export const profileHandlers = [
  http.get('/api/users/:userId', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const user = db.users.find(({id}) => id === params.userId);
    return user ? HttpResponse.json(toUserProfileDto(user, requester)) : notFound();
  }),

  http.patch('/api/users/:userId', async ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    if (requester.id !== params.userId) return forbidden();
    const form = await request.formData();
    const requestPart = form.get('request');
    const image = form.get('image');
    if (!(requestPart instanceof File) || requestPart.type !== 'application/json') {
      return fail(400, 'MissingServletRequestPartException', '올바른 입력이 아닙니다.');
    }
    const {name} = JSON.parse(await requestPart.text()) as UserUpdateRequest;
    if (name !== undefined && (!name.trim() || name.length < 2 || name.length > 20)) {
      return fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.', {
        name: '이름은 2자 이상 20자 이하여야 합니다.',
      });
    }
    if (name !== undefined) requester.name = name;
    if (image instanceof File) requester.profileImageUrl = await toDataUrl(image);
    saveDb();
    return HttpResponse.json(toUserDto(requester));
  }),

  http.get('/api/users/:userId/playlists', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    if (!db.users.some(({id}) => id === params.userId)) return notFound();
    const url = new URL(request.url);
    const playlists = findPlaylists(String(params.userId), url.searchParams.get('relation')).map(playlist =>
      toPlaylistCardDto(playlist, requester.id),
    );
    return HttpResponse.json<CursorResponsePlaylistCard>(paginate(playlists, url, playlist => playlist.updatedAt));
  }),
];
