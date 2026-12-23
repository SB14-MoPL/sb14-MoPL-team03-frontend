import {http, HttpResponse} from 'msw';
import type {CommentDto, CursorResponseComment} from '@/apis/types';
import {toCommentDto} from '../convert';
import {db, saveDb} from '../db';
import type {MockComment} from '../playlistSeed';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';

const COMMENTS_PATH = '/api/playlists/:playlistId/comments';
const COMMENT_PATH = `${COMMENTS_PATH}/:commentId`;
type CommentPathParams = {playlistId: string; commentId: string};

async function readText(request: Request) {
  const {text} = (await request.json()) as {text: string};
  return text.trim() && text.length <= 500 ? text : undefined;
}
const badRequest = () => fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.');

/** 고칠 수 있는 회원(작성자와 관리자)인지 확인하고 댓글을 찾는다. */
function findEditable(request: Request, {playlistId, commentId}: CommentPathParams) {
  const requester = findRequester(request);
  if (!requester) return {error: unauthorized()};
  const comment = db.comments.find(({id, playlistId: parentId}) => id === commentId && parentId === playlistId);
  if (!comment) return {error: notFound()};
  if (comment.authorId !== requester.id && requester.role !== 'ADMIN') return {error: forbidden()};
  return {comment};
}

export const commentHandlers = [
  http.get(COMMENTS_PATH, ({request, params}) => {
    if (!findRequester(request)) return unauthorized();
    if (!db.playlists.some(({id}) => id === params.playlistId)) return notFound();
    const comments = db.comments.filter(({playlistId}) => playlistId === params.playlistId).map(toCommentDto);
    return HttpResponse.json<CursorResponseComment>(
      paginate(comments, new URL(request.url), comment => comment.createdAt),
    );
  }),

  http.post<{playlistId: string}>(COMMENTS_PATH, async ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    if (!db.playlists.some(({id}) => id === params.playlistId)) return notFound();
    const text = await readText(request);
    if (!text) return badRequest();
    const now = new Date().toISOString();
    const comment: MockComment = {
      id: crypto.randomUUID(),
      playlistId: params.playlistId,
      authorId: requester.id,
      text,
      createdAt: now,
      updatedAt: now,
    };
    db.comments.push(comment);
    saveDb();
    return HttpResponse.json<CommentDto>(toCommentDto(comment), {status: 201});
  }),

  http.patch<CommentPathParams>(COMMENT_PATH, async ({request, params}) => {
    const {comment, error} = findEditable(request, params);
    if (!comment) return error;
    const text = await readText(request);
    if (!text) return badRequest();
    Object.assign(comment, {text, updatedAt: new Date().toISOString()});
    saveDb();
    return HttpResponse.json<CommentDto>(toCommentDto(comment));
  }),

  http.delete<CommentPathParams>(COMMENT_PATH, ({request, params}) => {
    const {comment, error} = findEditable(request, params);
    if (!comment) return error;
    db.comments = db.comments.filter(({id}) => id !== comment.id);
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),
];
