import type {CommentDto, ContentDto, PlaylistCardDto, ReviewDto, UserDto} from '@/apis/types';
import {db} from './db';
import type {MockComment, MockPlaylist} from './playlistSeed';
import type {MockContent, MockReview, MockUser} from './seed';

// Mock 데이터를 응답 DTO로 바꾼다.

export const toUserDto = ({password, ...user}: MockUser): UserDto => user;

function toUserSummary(userId: string) {
  const {id, name, profileImageUrl} = db.users.find(user => user.id === userId)!;
  return {userId: id, name, profileImageUrl};
}

export function toReviewDto({authorId, ...review}: MockReview): ReviewDto {
  return {...review, author: toUserSummary(authorId)};
}

export function toCommentDto({authorId, ...comment}: MockComment): CommentDto {
  return {...comment, author: toUserSummary(authorId)};
}

/** 구독과 반응은 요청한 회원에 따라 다르다. */
export function toPlaylistCardDto(playlist: MockPlaylist, requesterId: string): PlaylistCardDto {
  const {ownerId, items, reactions, subscriberIds, ...rest} = playlist;
  const kinds = Object.values(reactions);
  const myReaction = reactions[requesterId];
  return {
    ...rest,
    owner: toUserSummary(ownerId),
    videoCount: items.length,
    preview: items[0]!.video,
    likeCount: kinds.filter(kind => kind === 'LIKE').length,
    dislikeCount: kinds.filter(kind => kind === 'DISLIKE').length,
    subscriberCount: subscriberIds.length,
    subscribedByMe: subscriberIds.includes(requesterId),
    myReaction: myReaction ? {kind: myReaction} : null,
  };
}

export function toContentDto(content: MockContent): ContentDto {
  const ratings = db.reviews.filter(review => review.contentId === content.id).map(review => review.rating);
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  return {...content, averageRating: ratings.length ? sum / ratings.length : 0, reviewCount: ratings.length};
}
