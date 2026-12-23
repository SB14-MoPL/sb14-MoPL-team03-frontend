import type {ContentDto, ReviewDto, UserDto} from '@/apis/types';
import {db} from './db';
import {countWatchers} from './rooms';
import type {MockContent, MockReview, MockUser} from './seed';

// Mock 데이터를 응답 DTO로 바꾼다.

export const toUserDto = ({password, ...user}: MockUser): UserDto => user;

export function toReviewDto({authorId, ...review}: MockReview): ReviewDto {
  const author = db.users.find(user => user.id === authorId)!;
  return {...review, author: {userId: author.id, name: author.name, profileImageUrl: author.profileImageUrl}};
}

export function toContentDto(content: MockContent): ContentDto {
  const ratings = db.reviews.filter(review => review.contentId === content.id).map(review => review.rating);
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  return {
    ...content,
    watcherCount: countWatchers(content.id),
    averageRating: ratings.length ? sum / ratings.length : 0,
    reviewCount: ratings.length,
  };
}
