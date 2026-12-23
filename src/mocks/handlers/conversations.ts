import {http, HttpResponse} from 'msw';
import type {
  ConversationCreateRequest,
  ConversationDto,
  CursorResponseConversationDto,
  CursorResponseDirectMessageDto,
  UserProfileDto,
} from '@/apis/types';
import {toConversationDto, toMessageDto, toUserDto} from '../convert';
import {db, saveDb} from '../db';
import {isValidContent, sendDirectMessage} from '../directMessages';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import type {MockConversation} from '../seed';

const invalid = () => fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.');
const findWith = (myId: string, userId: string) =>
  db.conversations.find(({userIds}) => userIds.includes(myId) && userIds.includes(userId));

/** 대화 당사자면 회원과 대화를, 아니면 오류 응답을 돌려준다. */
function findParticipant(request: Request, conversationId: unknown) {
  const requester = findRequester(request);
  if (!requester) return {error: unauthorized()};
  const conversation = db.conversations.find(({id}) => id === conversationId);
  if (!conversation) return {error: notFound()};
  if (!conversation.userIds.includes(requester.id)) return {error: forbidden()};
  return {requester, conversation};
}

export const conversationHandlers = [
  http.get('/api/conversations', ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const url = new URL(request.url);
    const keyword = url.searchParams.get('keywordLike')?.toLowerCase() ?? '';
    const conversations = db.conversations
      .filter(({userIds}) => userIds.includes(requester.id))
      .map(conversation => toConversationDto(conversation, requester.id))
      .filter(conversation => conversation.with.name.toLowerCase().includes(keyword));
    return HttpResponse.json<CursorResponseConversationDto>(
      paginate(conversations, url, ({lastestMessage}) => lastestMessage.createdAt),
    );
  }),

  http.post('/api/conversations', async ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {withUserId, content} = (await request.json()) as ConversationCreateRequest;
    if (!isValidContent(content) || withUserId === requester.id) return invalid();
    if (!db.users.some(({id}) => id === withUserId)) return notFound();
    const conversation: MockConversation = findWith(requester.id, withUserId) ?? {
      id: crypto.randomUUID(),
      userIds: [requester.id, withUserId],
      lastReadMessageIds: {},
    };
    sendDirectMessage(conversation, requester.id, content);
    return HttpResponse.json(toConversationDto(conversation, requester.id), {status: 201});
  }),

  http.get('/api/conversations/with', ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const conversation = findWith(requester.id, new URL(request.url).searchParams.get('userId') ?? '');
    return HttpResponse.json<ConversationDto | null>(
      conversation ? toConversationDto(conversation, requester.id) : null,
    );
  }),

  http.get('/api/conversations/:conversationId', ({request, params}) => {
    const {error, requester, conversation} = findParticipant(request, params.conversationId);
    return error ?? HttpResponse.json(toConversationDto(conversation, requester.id));
  }),

  http.get('/api/conversations/:conversationId/direct-messages', ({request, params}) => {
    const {error, conversation} = findParticipant(request, params.conversationId);
    if (error) return error;
    const messages = db.messages.filter(({conversationId}) => conversationId === conversation.id).map(toMessageDto);
    return HttpResponse.json<CursorResponseDirectMessageDto>(
      paginate(messages, new URL(request.url), ({createdAt}) => createdAt),
    );
  }),

  http.post('/api/conversations/:conversationId/direct-messages/:messageId/read', ({request, params}) => {
    const {error, requester, conversation} = findParticipant(request, params.conversationId);
    if (error) return error;
    const message = db.messages.find(({id}) => id === params.messageId);
    if (message?.conversationId !== conversation.id || message.senderId === requester.id) return notFound();
    const lastRead = db.messages.find(({id}) => id === conversation.lastReadMessageIds[requester.id]);
    if (!lastRead || lastRead.createdAt < message.createdAt) {
      conversation.lastReadMessageIds[requester.id] = message.id;
      saveDb();
    }
    return new HttpResponse(null, {status: 204});
  }),

  // 첫 메시지를 쓸 때 상대 이름을 보여주는 데 쓴다. 프로필 Mock이 생기면 이 핸들러는 지운다.
  http.get('/api/users/:userId', ({request, params}) => {
    if (!findRequester(request)) return unauthorized();
    const user = db.users.find(({id}) => id === params.userId);
    if (!user) return notFound();
    const {email, ...profile} = toUserDto(user);
    return HttpResponse.json<UserProfileDto>({
      ...profile,
      followerCount: 0,
      followingCount: 0,
      playlistCount: 0,
      myFollowId: null,
      watching: null,
    });
  }),
];
