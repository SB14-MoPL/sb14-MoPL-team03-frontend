import {type DefaultBodyType, HttpResponse} from 'msw';
import type {ErrorResponse} from '@/apis/types';
import {db} from './db';

/** 백엔드 GlobalExceptionHandler와 같은 모양의 오류 응답 */
export function fail(status: number, exceptionName: string, message: string, details: ErrorResponse['details'] = {}) {
  const body: ErrorResponse = {exceptionName, message, details};
  return HttpResponse.json<DefaultBodyType>(body, {status});
}

export const unauthorized = () => fail(401, 'AuthenticationException', '인증이 필요합니다.');
export const forbidden = () => fail(403, 'AccessDeniedException', '접근 권한이 없습니다.');
export const notFound = () => fail(404, 'MoplException', '요청한 리소스를 찾을 수 없습니다.');

/** 요청의 액세스 토큰으로 로그인한 회원을 찾는다. */
export const findRequester = (request: Request) => findUserByToken(request.headers.get('Authorization'));

/** authorization은 'Bearer 토큰' 형식이다. */
export function findUserByToken(authorization: string | null | undefined) {
  const {session} = db;
  if (!session || authorization !== `Bearer ${session.accessToken}`) return undefined;
  return db.users.find(user => user.id === session.userId);
}

/** 정렬한 뒤 cursor, idAfter 다음 항목부터 limit개를 잘라 커서 목록 응답을 만든다. */
export function paginate<T extends {id: string}>(items: T[], url: URL, sortValue: (item: T) => string | number) {
  const params = url.searchParams;
  const limit = Number(params.get('limit'));
  const sortDirection = params.get('sortDirection') === 'ASCENDING' ? 'ASCENDING' : 'DESCENDING';
  const sign = sortDirection === 'ASCENDING' ? 1 : -1;
  const compare = (a: string | number, b: string | number) => (a < b ? -1 : a > b ? 1 : 0);
  const comparePosition = (item: T, value: string | number, id: string) =>
    sign * (compare(sortValue(item), value) || compare(item.id, id));
  const sorted = items.toSorted((a, b) => comparePosition(a, sortValue(b), b.id));

  // 기준 항목이 그사이 지워졌어도 이어지도록 항목을 찾지 않고 정렬 위치를 비교한다.
  const cursor = params.get('cursor');
  const idAfter = params.get('idAfter');
  const isAfterCursor = (item: T) => {
    if (cursor === null || idAfter === null) return true;
    return comparePosition(item, typeof sortValue(item) === 'number' ? Number(cursor) : cursor, idAfter) > 0;
  };
  const rest = sorted.filter(isAfterCursor);
  const data = rest.slice(0, limit);
  const hasNext = rest.length > limit;
  const last = hasNext ? data.at(-1) : undefined;
  return {
    data,
    nextCursor: last ? String(sortValue(last)) : null,
    nextIdAfter: last?.id ?? null,
    hasNext,
    totalCount: items.length,
    sortBy: params.get('sortBy') ?? '',
    sortDirection,
  } as const;
}
