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
export function findRequester(request: Request) {
  const {session} = db;
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) return undefined;
  return db.users.find(user => user.id === session.userId);
}

/** 정렬한 뒤 cursor, idAfter 다음 항목부터 limit개를 잘라 커서 목록 응답을 만든다. */
export function paginate<T extends {id: string}>(items: T[], url: URL, sortValue: (item: T) => string | number) {
  const params = url.searchParams;
  const limit = Number(params.get('limit'));
  const sortDirection = params.get('sortDirection') === 'ASCENDING' ? 'ASCENDING' : 'DESCENDING';
  const sign = sortDirection === 'ASCENDING' ? 1 : -1;
  const compare = <V extends string | number>(a: V, b: V) => (a < b ? -1 : a > b ? 1 : 0);
  const sorted = items.toSorted((a, b) => sign * (compare(sortValue(a), sortValue(b)) || compare(a.id, b.id)));

  const start = sorted.findIndex(item => item.id === params.get('idAfter')) + 1;
  const data = sorted.slice(start, start + limit);
  const hasNext = start + limit < sorted.length;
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
