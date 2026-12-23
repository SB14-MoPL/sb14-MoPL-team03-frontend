import {delay, http, HttpResponse} from 'msw';
import type {
  ContentDetailDto,
  ContentDto,
  CursorResponseContentDto,
  CursorResponseReviewDto,
  JwtDto,
  ReviewCreateRequest,
  ReviewDto,
  ReviewUpdateRequest,
  UserCreateRequest,
  UserDto,
} from '@/apis/types';
import {db, saveDb} from './db';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from './respond';
import type {MockContent, MockReview, MockUser} from './seed';

const toUserDto = ({password, ...user}: MockUser): UserDto => user;

function toReviewDto({authorId, ...review}: MockReview): ReviewDto {
  const author = db.users.find(user => user.id === authorId)!;
  return {...review, author: {userId: author.id, name: author.name, profileImageUrl: author.profileImageUrl}};
}

function toContentDto(content: MockContent): ContentDto {
  const ratings = db.reviews.filter(review => review.contentId === content.id).map(review => review.rating);
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  return {...content, averageRating: ratings.length ? sum / ratings.length : 0, reviewCount: ratings.length};
}

function startSession(user: MockUser) {
  const accessToken = crypto.randomUUID();
  db.session = {userId: user.id, accessToken};
  saveDb();
  return HttpResponse.json<JwtDto>({userDto: toUserDto(user), accessToken, temporaryPasswordUsed: false});
}

function validateReview({rating, text}: ReviewUpdateRequest) {
  const isValid = Number.isInteger(rating) && rating >= 1 && rating <= 5 && text.trim() && text.length <= 1000;
  return isValid ? undefined : fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.');
}

export const handlers = [
  // 모든 요청에 먼저 적용한다. 아무것도 돌려주지 않으면 아래 핸들러로 넘어간다.
  http.all('/api/*', async ({request, cookies}) => {
    await delay();
    const token = request.headers.get('X-XSRF-TOKEN');
    if (request.method !== 'GET' && (!token || token !== cookies['XSRF-TOKEN'])) return forbidden();
  }),

  http.get(
    '/api/auth/csrf-token',
    () => new HttpResponse(null, {status: 204, headers: {'Set-Cookie': `XSRF-TOKEN=${crypto.randomUUID()}; Path=/`}}),
  ),

  http.post('/api/users', async ({request}) => {
    const {email, name, password} = (await request.json()) as UserCreateRequest;
    if (db.users.some(user => user.email === email.toLowerCase())) {
      return fail(409, 'MoplException', '이미 가입한 이메일입니다.');
    }
    const user: MockUser = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      email: email.toLowerCase(),
      name,
      profileImageUrl: null,
      role: 'USER',
      locked: false,
      password,
    };
    db.users.push(user);
    saveDb();
    return HttpResponse.json(toUserDto(user), {status: 201});
  }),

  http.post('/api/auth/sign-in', async ({request}) => {
    const form = new URLSearchParams(await request.text());
    const user = db.users.find(({email}) => email === form.get('username')?.toLowerCase());
    if (!user || user.password !== form.get('password')) {
      return fail(401, 'BadCredentialsException', '이메일 또는 비밀번호가 올바르지 않습니다.');
    }
    return startSession(user);
  }),

  http.post('/api/auth/refresh', () => {
    const user = db.users.find(({id}) => id === db.session?.userId);
    return user ? startSession(user) : unauthorized();
  }),

  http.post('/api/auth/sign-out', () => {
    db.session = null;
    saveDb();
    return new HttpResponse(null, {status: 204});
  }),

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
