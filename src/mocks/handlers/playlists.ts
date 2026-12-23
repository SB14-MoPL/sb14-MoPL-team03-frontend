import {http, HttpResponse} from 'msw';
import type {
  CursorResponseGroup,
  CursorResponsePlaylistCard,
  PlaylistCardDto,
  PlaylistCreateRequest,
  PlaylistDto,
  VideoDto,
} from '@/apis/types';
import {toContentDto, toPlaylistCardDto} from '../convert';
import {db, saveDb} from '../db';
import type {MockPlaylist} from '../playlistSeed';
import {fail, findRequester, notFound, paginate, unauthorized} from '../respond';
import {checkLink} from '../videos';

const badRequest = () => fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.');
const isValidText = (text: string, maxLength: number) => !!text.trim() && text.length <= maxLength;

/** 크기를 문자열로 비교할 수 있게 자릿수를 맞춘다. */
const rank = (value: number) => String(value).padStart(16, '0');

/** 정렬 기준값. 내림차순으로 읽는다. */
function sortValue(sortBy: string | null, {createdAt, updatedAt, likeCount, dislikeCount}: PlaylistCardDto) {
  // 좋아요 수가 같으면 먼저 만든 목록이 앞이다.
  if (sortBy === 'likes') return `${rank(likeCount)}:${rank(1e15 - Date.parse(createdAt))}`;
  // 관련도는 좋아요에서 싫어요를 뺀 값이고, 같으면 최신순이다.
  if (sortBy === 'relevance') return `${rank(1e9 + likeCount - dislikeCount)}:${updatedAt}`;
  return updatedAt;
}

/** 제목과 작성자로 찾는다. 플레이리스트 탭(TAB)에서는 작품 제목으로도 찾는다. */
function findPlaylists(contentId: string, url: URL, requesterId: string, view: string | null) {
  const keyword = url.searchParams.get('keywordLike')?.toLowerCase() ?? '';
  const contentTitle = db.contents.find(({id}) => id === contentId)!.title;
  return db.playlists
    .filter(playlist => playlist.contentId === contentId)
    .map(playlist => toPlaylistCardDto(playlist, requesterId))
    .filter(({title, owner}) =>
      [title, owner.name, ...(view === 'TAB' ? [contentTitle] : [])].some(text => text.toLowerCase().includes(keyword)),
    );
}

const paginateCards = (cards: PlaylistCardDto[], url: URL): CursorResponsePlaylistCard =>
  paginate(cards, url, card => sortValue(url.searchParams.get('sortBy'), card));

/** 상세 응답에 함께 담는 영상 첫 페이지 */
const FIRST_ITEMS_URL = new URL('http://localhost/?limit=5&sortBy=position&sortDirection=ASCENDING');

function toPlaylistDto(playlist: MockPlaylist, requesterId: string): PlaylistDto {
  return {
    ...toPlaylistCardDto(playlist, requesterId),
    content: toContentDto(db.contents.find(({id}) => id === playlist.contentId)!),
    items: paginate(playlist.items, FIRST_ITEMS_URL, item => item.position),
  };
}

export const playlistHandlers = [
  http.get('/api/playlists', ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const url = new URL(request.url);
    const type = url.searchParams.get('typeEqual');
    // 묶음마다 5개씩 담고, 이어서는 작품별 API로 읽는다.
    const cardsUrl = new URL(url);
    cardsUrl.searchParams.set('limit', '5');
    ['cursor', 'idAfter'].forEach(name => cardsUrl.searchParams.delete(name));
    // 작품 순서는 정렬과 상관없이 저장한 순서로 고정한다.
    const groupsUrl = new URL(url);
    groupsUrl.searchParams.set('sortDirection', 'ASCENDING');

    const groups = db.contents
      .map((content, order) => ({id: content.id, order, content}))
      .filter(({content}) => !type || content.type === type)
      .map(group => ({...group, cards: findPlaylists(group.id, url, requester.id, 'TAB')}))
      .filter(({cards}) => cards.length > 0);
    const page = paginate(groups, groupsUrl, group => group.order);
    return HttpResponse.json<CursorResponseGroup>({
      ...page,
      data: page.data.map(({content, cards}) => ({
        content: toContentDto(content),
        matchedCount: cards.length,
        playlists: paginateCards(cards, cardsUrl),
      })),
    });
  }),

  http.get<{contentId: string}>('/api/contents/:contentId/playlists', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    if (!db.contents.some(({id}) => id === params.contentId)) return notFound();
    const url = new URL(request.url);
    const cards = findPlaylists(params.contentId, url, requester.id, url.searchParams.get('view'));
    return HttpResponse.json<CursorResponsePlaylistCard>(paginateCards(cards, url));
  }),

  http.post('/api/playlists', async ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {contentId, title, description, url} = (await request.json()) as PlaylistCreateRequest;
    if (!isValidText(title, 50) || !isValidText(description, 500)) return badRequest();
    if (!db.contents.some(({id}) => id === contentId)) return notFound();
    const {video, error} = checkLink(url);
    if (!video) return error;
    const now = new Date().toISOString();
    const playlist: MockPlaylist = {
      id: crypto.randomUUID(),
      contentId,
      ownerId: requester.id,
      title,
      description,
      createdAt: now,
      updatedAt: now,
      items: [{id: crypto.randomUUID(), position: 1, video}],
      reactions: {},
      subscriberIds: [],
    };
    db.playlists.push(playlist);
    saveDb();
    return HttpResponse.json<PlaylistDto>(toPlaylistDto(playlist, requester.id), {status: 201});
  }),

  http.post('/api/videos/preview', async ({request}) => {
    if (!findRequester(request)) return unauthorized();
    const {url} = (await request.json()) as {url: string};
    const {video, error} = checkLink(url);
    return video ? HttpResponse.json<VideoDto>(video) : error;
  }),
];
