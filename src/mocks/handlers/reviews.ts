import {http, HttpResponse} from 'msw';
import type {CursorResponseReviewDto, ReviewCreateRequest, ReviewUpdateRequest} from '@/apis/types';
import {toReviewDto} from '../convert';
import {db, saveDb} from '../db';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import type {MockReview} from '../seed';

function validateReview({rating, text}: ReviewUpdateRequest) {
  const isValid = Number.isInteger(rating) && rating >= 1 && rating <= 5 && text.trim() && text.length <= 1000;
  return isValid ? undefined : fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.');
}

export const reviewHandlers = [
  http.get('/api/reviews', ({request}) => {
    if (!findRequester(request)) return unauthorized();
    const url = new URL(request.url);
    const reviews = db.reviews
      .filter(review => review.contentId === url.searchParams.get('contentId'))
      .map(toReviewDto);
    return HttpResponse.json<CursorResponseReviewDto>(paginate(reviews, url, review => review.createdAt));
  }),

  http.post('/api/reviews', async ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {contentId, rating, text} = (await request.json()) as ReviewCreateRequest;
    const invalid = validateReview({rating, text});
    if (invalid) return invalid;
    if (!db.contents.some(({id}) => id === contentId)) return notFound();
    if (db.reviews.some(review => review.contentId === contentId && review.authorId === requester.id)) {
      return fail(409, 'MoplException', '이미 이 작품에 리뷰를 작성했습니다.');
    }
    const now = new Date().toISOString();
    const review: MockReview = {
      id: crypto.randomUUID(),
      contentId,
      authorId: requester.id,
      rating,
      text,
      createdAt: now,
      updatedAt: now,
    };
    db.reviews.push(review);
    saveDb();
    return HttpResponse.json(toReviewDto(review), {status: 201});
  }),

  http.patch('/api/reviews/:reviewId', async ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const review = db.reviews.find(({id}) => id === params.reviewId);
    if (!review) return notFound();
    if (review.authorId !== requester.id && requester.role !== 'ADMIN') return forbidden();
    const {rating, text} = (await request.json()) as ReviewUpdateRequest;
    const invalid = validateReview({rating, text});
    if (invalid) return invalid;
    Object.assign(review, {rating, text, updatedAt: new Date().toISOString()});
    saveDb();
    return HttpResponse.json(toReviewDto(review));
  }),

  http.delete('/api/reviews/:reviewId', ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const review = db.reviews.find(({id}) => id === params.reviewId);
    if (!review) return notFound();
    if (review.authorId !== requester.id && requester.role !== 'ADMIN') return forbidden();
    db.reviews = db.reviews.filter(({id}) => id !== review.id);
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),
];
