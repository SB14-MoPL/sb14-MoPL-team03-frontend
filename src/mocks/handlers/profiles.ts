import {http, HttpResponse} from 'msw';
import type {
  CursorResponsePlaylistCard,
  PlaylistCard,
  UserProfileDto,
  UserSummary,
  UserUpdateRequest,
} from '@/apis/types';
import {toContentDto, toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import type {MockUser} from '../seed';

// 플레이리스트와 시청룸의 Mock이 생기면 아래 두 목록은 그 데이터로 바꾼다.

// [작품 번호, 작성자 번호, 제목, 영상 수, 좋아요 수, 구독한 회원 번호]
const PLAYLISTS: [number, number, string, number, number, number[]][] = [
  [0, 1, '등대 예고편 모음', 7, 3, [0, 3]],
  [0, 2, 'OST와 해석', 2, 1, []],
  [1, 0, '1화 하이라이트', 1, 2, [1]],
  [3, 1, '여름 분위기 영상', 3, 0, []],
  [0, 1, '배우 다른 작품', 4, 1, []],
  [1, 1, '시장 골목 촬영기', 2, 0, []],
  [2, 1, '지난 시즌 골 모음', 5, 2, []],
  [4, 1, '야식 만들기', 3, 1, []],
  [5, 1, '마라톤 준비 운동', 2, 0, []],
];
// 시청룸에 있는 회원. [회원 번호, 작품 번호]
const WATCHING: [number, number][] = [
  [2, 0],
  [3, 0],
  [4, 4],
];

const mockId = (kind: string, index: number) => `0000000${kind}-0000-4000-8000-${String(index).padStart(12, '0')}`;
const THUMBNAIL_URL = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#34343d"/><path d="M68 30l28 15-28 15z" fill="#ccccd6"/></svg>')}`;

const toUserSummary = ({id, name, profileImageUrl}: MockUser): UserSummary => ({userId: id, name, profileImageUrl});

function findPlaylists(userId: string, relation: string | null, requester: MockUser): PlaylistCard[] {
  return PLAYLISTS.flatMap(([content, owner, title, videoCount, likeCount, subscribers], i) => {
    const subscriberIds = subscribers.map(index => db.users[index]!.id);
    const isIncluded = relation === 'SUBSCRIBED' ? subscriberIds.includes(userId) : db.users[owner]!.id === userId;
    if (!isIncluded) return [];
    const createdAt = new Date(Date.UTC(2026, 11, 22 - i)).toISOString();
    return {
      id: mockId('a', i + 1),
      contentId: db.contents[content]!.id,
      title,
      description: '함께 보기 좋은 영상을 모았습니다.',
      owner: toUserSummary(db.users[owner]!),
      updatedAt: createdAt,
      createdAt,
      videoCount,
      preview: {
        youtubeVideoId: `mopl${String(i + 1).padStart(7, '0')}`,
        title: `${title} 1편`,
        channel: '예시 채널',
        thumbnailUrl: THUMBNAIL_URL,
        durationSeconds: 120,
      },
      likeCount,
      dislikeCount: 0,
      subscriberCount: subscribers.length,
      subscribedByMe: subscriberIds.includes(requester.id),
      myReaction: null,
    };
  });
}

function findWatching(user: MockUser): UserProfileDto['watching'] {
  const index = WATCHING.findIndex(([watcher]) => db.users[watcher]!.id === user.id);
  if (index === -1) return null;
  const {id, type, title, description, thumbnailUrl, tags, averageRating, reviewCount} = toContentDto(
    db.contents[WATCHING[index]![1]]!,
  );
  return {
    id: mockId('b', index + 1),
    createdAt: new Date(Date.UTC(2026, 11, 23)).toISOString(),
    watcher: toUserSummary(user),
    content: {id, type, title, description, thumbnailUrl, tags, averageRating, reviewCount},
    roomId: mockId('c', WATCHING[index]![1] + 1),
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
    playlistCount: findPlaylists(id, 'OWNED', requester).length,
    myFollowId: db.follows.find(follow => follow.followerId === requester.id && follow.followeeId === id)?.id ?? null,
    watching: findWatching(user),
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
    const playlists = findPlaylists(String(params.userId), url.searchParams.get('relation'), requester);
    return HttpResponse.json<CursorResponsePlaylistCard>(paginate(playlists, url, playlist => playlist.updatedAt));
  }),
];
