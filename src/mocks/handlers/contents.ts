import {http, HttpResponse} from 'msw';
import type {ContentDetailDto, CursorResponseContentDto} from '@/apis/types';
import {toContentDto, toReviewDto} from '../convert';
import {db} from '../db';
import {findRequester, notFound, paginate, unauthorized} from '../respond';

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
];
