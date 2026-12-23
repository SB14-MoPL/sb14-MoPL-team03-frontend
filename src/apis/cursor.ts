/** 목록을 이어서 불러올 때 보내는 값. 첫 요청에서는 둘 다 비운다. */
export interface CursorParams {
  cursor?: string;
  idAfter?: string;
}

interface CursorPage {
  hasNext: boolean;
  nextCursor: string | null;
  nextIdAfter: string | null;
}

/** 커서 목록을 읽는 useInfiniteQuery에 함께 넘기는 옵션 */
export const cursorPaging = {
  initialPageParam: {} as CursorParams,
  getNextPageParam: ({hasNext, nextCursor, nextIdAfter}: CursorPage): CursorParams | undefined =>
    hasNext ? {cursor: nextCursor ?? undefined, idAfter: nextIdAfter ?? undefined} : undefined,
};
