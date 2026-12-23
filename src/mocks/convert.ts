import type {ContentDto, ConversationDto, DirectMessageDto, ReviewDto, UserDto, UserSummary} from '@/apis/types';
import {db} from './db';
import type {MockContent, MockConversation, MockMessage, MockReview, MockUser} from './seed';

// Mock 데이터를 응답 DTO로 바꾼다.

export const toUserDto = ({password, ...user}: MockUser): UserDto => user;

function toUserSummary(userId: string): UserSummary {
  const user = db.users.find(({id}) => id === userId)!;
  return {userId, name: user.name, profileImageUrl: user.profileImageUrl};
}

export const toReviewDto = ({authorId, ...review}: MockReview): ReviewDto => ({
  ...review,
  author: toUserSummary(authorId),
});

const findPartnerId = ({userIds}: MockConversation, userId: string) => userIds.find(id => id !== userId)!;

export function toMessageDto({senderId, ...message}: MockMessage): DirectMessageDto {
  const conversation = db.conversations.find(({id}) => id === message.conversationId)!;
  return {
    ...message,
    sender: toUserSummary(senderId),
    receiver: toUserSummary(findPartnerId(conversation, senderId)),
  };
}

/** userId인 회원이 보는 대화 */
export function toConversationDto(conversation: MockConversation, userId: string): ConversationDto {
  const messages = db.messages
    .filter(({conversationId}) => conversationId === conversation.id)
    .toSorted((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const lastReadMessageId = conversation.lastReadMessageIds[userId] ?? null;
  const lastReceived = messages.findLast(({senderId}) => senderId !== userId);
  return {
    id: conversation.id,
    with: toUserSummary(findPartnerId(conversation, userId)),
    lastestMessage: toMessageDto(messages.at(-1)!),
    lastReadMessageId,
    hasUnread: !!lastReceived && lastReceived.id !== lastReadMessageId,
  };
}

export function toContentDto(content: MockContent): ContentDto {
  const ratings = db.reviews.filter(review => review.contentId === content.id).map(review => review.rating);
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  return {...content, averageRating: ratings.length ? sum / ratings.length : 0, reviewCount: ratings.length};
}
