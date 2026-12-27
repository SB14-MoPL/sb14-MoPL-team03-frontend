import {http, HttpResponse} from 'msw';
import type {
  CursorResponseGroup,
  CursorResponseItem,
  CursorResponsePlaylistCard,
  PlaylistCardDto,
  PlaylistCreateRequest,
  PlaylistDto,
  PlaylistItemDto,
  PlaylistUpdateRequest,
  ReactionKind,
  VideoDto,
} from '@/apis/types';
import {toContentDto, toPlaylistCardDto} from '../convert';
import {db, saveDb} from '../db';
import {notify, notifyFollowers} from '../notify';
import type {MockPlaylist} from '../playlistSeed';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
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

/** 고칠 수 있는 회원(작성자와 관리자)인지 확인하고 플레이리스트를 찾는다. */
function findEditable(request: Request, playlistId: string) {
  const requester = findRequester(request);
  if (!requester) return {error: unauthorized()};
  const playlist = db.playlists.find(({id}) => id === playlistId);
  if (!playlist) return {error: notFound()};
  if (playlist.ownerId !== requester.id && requester.role !== 'ADMIN') return {error: forbidden()};
  return {requester, playlist};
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
    const {contentId, title, description, urls} = (await request.json()) as PlaylistCreateRequest;
    if (!isValidText(title, 50) || !isValidText(description, 500) || !urls?.length) return badRequest();
    if (!db.contents.some(({id}) => id === contentId)) return notFound();
    const videos: VideoDto[] = [];
    for (const url of urls) {
      const {video, error} = checkLink(url);
      if (!video) return error;
      if (videos.some(({youtubeVideoId}) => youtubeVideoId === video.youtubeVideoId)) {
        return fail(409, 'MoplException', '같은 영상이 두 번 들어 있습니다.');
      }
      videos.push(video);
    }
    const now = new Date().toISOString();
    const playlist: MockPlaylist = {
      id: crypto.randomUUID(),
      contentId,
      ownerId: requester.id,
      title,
      description,
      createdAt: now,
      updatedAt: now,
      items: videos.map((video, i) => ({id: crypto.randomUUID(), position: i + 1, video})),
      reactions: {},
      subscriberIds: [],
    };
    db.playlists.push(playlist);
    saveDb();
    notifyFollowers(requester.id, {
      kind: 'PLAYLIST',
      title: '새 플레이리스트',
      content: `${requester.name}님이 "${title}"을 만들었습니다.`,
    });
    return HttpResponse.json<PlaylistDto>(toPlaylistDto(playlist, requester.id), {status: 201});
  }),

  http.post('/api/videos/preview', async ({request}) => {
    if (!findRequester(request)) return unauthorized();
    const {url} = (await request.json()) as {url: string};
    const {video, error} = checkLink(url);
    return video ? HttpResponse.json<VideoDto>(video) : error;
  }),

  http.get('/api/playlists/:playlistId', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const playlist = db.playlists.find(({id}) => id === params.playlistId);
    return playlist ? HttpResponse.json<PlaylistDto>(toPlaylistDto(playlist, requester.id)) : notFound();
  }),

  http.patch<{playlistId: string}>('/api/playlists/:playlistId', async ({request, params}) => {
    const {requester, playlist, error} = findEditable(request, params.playlistId);
    if (!playlist) return error;
    const {title = playlist.title, description = playlist.description} =
      (await request.json()) as PlaylistUpdateRequest;
    if (!isValidText(title, 50) || !isValidText(description, 500)) return badRequest();
    if (title === playlist.title && description === playlist.description) {
      return fail(409, 'MoplException', '바뀐 내용이 없습니다.');
    }
    Object.assign(playlist, {title, description, updatedAt: new Date().toISOString()});
    saveDb();
    return HttpResponse.json<PlaylistCardDto>(toPlaylistCardDto(playlist, requester.id));
  }),

  http.delete<{playlistId: string}>('/api/playlists/:playlistId', ({request, params}) => {
    const {playlist, error} = findEditable(request, params.playlistId);
    if (!playlist) return error;
    db.playlists = db.playlists.filter(({id}) => id !== playlist.id);
    db.comments = db.comments.filter(({playlistId}) => playlistId !== playlist.id);
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),

  http.get('/api/playlists/:playlistId/items', ({request, params}) => {
    if (!findRequester(request)) return unauthorized();
    const playlist = db.playlists.find(({id}) => id === params.playlistId);
    if (!playlist) return notFound();
    return HttpResponse.json<CursorResponseItem>(paginate(playlist.items, new URL(request.url), item => item.position));
  }),

  http.post<{playlistId: string}>('/api/playlists/:playlistId/items', async ({request, params}) => {
    const {playlist, error} = findEditable(request, params.playlistId);
    if (!playlist) return error;
    const {video, error: linkError} = checkLink(((await request.json()) as {url: string}).url);
    if (!video) return linkError;
    if (playlist.items.some(item => item.video.youtubeVideoId === video.youtubeVideoId)) {
      return fail(409, 'MoplException', '이미 이 플레이리스트에 있는 영상입니다.');
    }
    const item: PlaylistItemDto = {id: crypto.randomUUID(), position: playlist.items.at(-1)!.position + 1, video};
    playlist.items.push(item);
    playlist.updatedAt = new Date().toISOString();
    saveDb();
    for (const userId of playlist.subscriberIds) {
      notify({userId, kind: 'VIDEO', title: '영상 추가', content: `구독한 "${playlist.title}"에 영상이 추가됐습니다.`});
    }
    return HttpResponse.json<PlaylistItemDto>(item, {status: 201});
  }),

  http.delete<{playlistId: string; itemId: string}>('/api/playlists/:playlistId/items/:itemId', ({request, params}) => {
    const {playlist, error} = findEditable(request, params.playlistId);
    if (!playlist) return error;
    if (!playlist.items.some(({id}) => id === params.itemId)) return notFound();
    if (playlist.items.length === 1) return fail(409, 'MoplException', '마지막 영상은 뺄 수 없습니다.');
    playlist.items = playlist.items.filter(({id}) => id !== params.itemId);
    playlist.updatedAt = new Date().toISOString();
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),

  http.put('/api/playlists/:playlistId/reaction', async ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const playlist = db.playlists.find(({id}) => id === params.playlistId);
    if (!playlist) return notFound();
    const {kind} = (await request.json()) as {kind: ReactionKind};
    playlist.reactions[requester.id] = kind;
    saveDb();
    return HttpResponse.json({kind});
  }),

  http.delete('/api/playlists/:playlistId/reaction', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const playlist = db.playlists.find(({id}) => id === params.playlistId);
    if (!playlist) return notFound();
    delete playlist.reactions[requester.id];
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),

  http.post('/api/playlists/:playlistId/subscription', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const playlist = db.playlists.find(({id}) => id === params.playlistId);
    if (!playlist) return notFound();
    if (playlist.ownerId === requester.id) return fail(409, 'MoplException', '자기 플레이리스트는 구독할 수 없습니다.');
    if (playlist.subscriberIds.includes(requester.id)) {
      return fail(409, 'MoplException', '이미 구독한 플레이리스트입니다.');
    }
    playlist.subscriberIds.push(requester.id);
    saveDb();
    notify({
      userId: playlist.ownerId,
      kind: 'SUBSCRIBE',
      title: '새 구독',
      content: `${requester.name}님이 "${playlist.title}"을 구독했습니다.`,
    });
    return new HttpResponse(null, {status: 204});
  }),

  http.delete('/api/playlists/:playlistId/subscription', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const playlist = db.playlists.find(({id}) => id === params.playlistId);
    if (!playlist) return notFound();
    playlist.subscriberIds = playlist.subscriberIds.filter(id => id !== requester.id);
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),
];
