import {http, HttpResponse} from 'msw';
import type {ContentCreateRequest, ContentDetailDto, ContentDto, CursorResponseContentDto} from '@/apis/types';
import {toContentDto, toReviewDto} from '../convert';
import {db, saveDb} from '../db';
import {inAllTabs} from '../realtime/tabs';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import {closeRoom} from '../roomActions';
import {findOpenRooms} from '../rooms';
import {type MockContent, posterUrl} from '../seed';

const MAX_IMAGE_BYTES = 1024 * 1024;

const invalidInput = (message = '올바른 입력이 아닙니다.') => fail(400, 'MethodArgumentNotValidException', message);

function findAdminError(request: Request) {
  const requester = findRequester(request);
  if (!requester) return unauthorized();
  return requester.role === 'ADMIN' ? undefined : forbidden();
}

/** multipart 본문에서 작품 정보와 썸네일 주소를 꺼낸다. 이미지는 탭에 저장할 수 있게 data URL로 바꾼다. */
async function readContentForm(request: Request) {
  const form = await request.formData();
  const part = form.get('request');
  if (!part) return {error: invalidInput()};
  const body = JSON.parse(typeof part === 'string' ? part : await part.text()) as ContentCreateRequest;
  const {title, description, tags} = body;
  if (!title.trim() || title.length > 100 || !description.trim() || description.length > 1000) {
    return {error: invalidInput()};
  }
  if (tags.some(tag => !tag.trim() || tag.length > 100)) return {error: invalidInput()};

  const image = form.get('thumbnail');
  if (!image || typeof image === 'string') return {body};
  if (image.size > MAX_IMAGE_BYTES) return {error: invalidInput('Mock에는 1MB 이하 이미지만 올릴 수 있습니다.')};
  const bytes = new Uint8Array(await image.arrayBuffer());
  const base64 = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
  return {body, thumbnailUrl: `data:${image.type};base64,${base64}`};
}

/** 작품과 함께 리뷰, 플레이리스트, 댓글도 없앤다. */
const removeContent = inAllTabs('remove-content', (contentId: string) => {
  db.contents = db.contents.filter(({id}) => id !== contentId);
  db.reviews = db.reviews.filter(review => review.contentId !== contentId);
  db.playlists = db.playlists.filter(playlist => playlist.contentId !== contentId);
  db.comments = db.comments.filter(({playlistId}) => db.playlists.some(({id}) => id === playlistId));
  saveDb();
});

export const contentHandlers = [
  http.get('/api/contents', ({request}) => {
    if (!findRequester(request)) return unauthorized();
    const url = new URL(request.url);
    const type = url.searchParams.get('typeEqual');
    const keyword = url.searchParams.get('keywordLike')?.toLowerCase() ?? '';
    const contents = db.contents
      .filter(content => !type || content.type === type)
      .filter(({title, description, tags}) =>
        [title, description, ...tags].some(value => value.toLowerCase().includes(keyword)),
      )
      .map(toContentDto);
    const isRate = url.searchParams.get('sortBy') === 'rate';
    return HttpResponse.json<CursorResponseContentDto>(
      paginate(contents, url, content => (isRate ? content.averageRating : content.createdAt)),
    );
  }),

  http.get('/api/contents/:contentId', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const content = db.contents.find(({id}) => id === params.contentId);
    if (!content) return notFound();
    const myReview = db.reviews.find(review => review.contentId === content.id && review.authorId === requester.id);
    return HttpResponse.json<ContentDetailDto>({
      ...toContentDto(content),
      myReview: myReview ? toReviewDto(myReview) : null,
    });
  }),

  http.post('/api/contents', async ({request}) => {
    const adminError = findAdminError(request);
    if (adminError) return adminError;
    const {body, thumbnailUrl, error} = await readContentForm(request);
    if (error) return error;
    const content: MockContent = {
      ...body,
      id: crypto.randomUUID(),
      thumbnailUrl: thumbnailUrl ?? posterUrl(body.title, 215),
      watcherCount: 0,
      createdAt: new Date().toISOString(),
    };
    db.contents.push(content);
    saveDb();
    return HttpResponse.json<ContentDto>(toContentDto(content), {status: 201});
  }),

  http.patch('/api/contents/:contentId', async ({request, params}) => {
    const adminError = findAdminError(request);
    if (adminError) return adminError;
    const content = db.contents.find(({id}) => id === params.contentId);
    if (!content) return notFound();
    const {body, thumbnailUrl, error} = await readContentForm(request);
    if (error) return error;
    Object.assign(content, body, thumbnailUrl && {thumbnailUrl});
    saveDb();
    return HttpResponse.json<ContentDto>(toContentDto(content));
  }),

  http.delete<{contentId: string}>('/api/contents/:contentId', ({request, params}) => {
    const adminError = findAdminError(request);
    if (adminError) return adminError;
    if (!db.contents.some(({id}) => id === params.contentId)) return notFound();
    for (const {room} of findOpenRooms())
      if (room.contentId === params.contentId) closeRoom(room.id, 'CONTENT_DELETED');
    removeContent(params.contentId);
    return new HttpResponse(null, {status: 204});
  }),
];
