import {hashKey, type QueryKey, useQueryClient} from '@tanstack/react-query';
import {useEffect} from 'react';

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

/**
 * 검색어나 정렬 같은 조건을 바꾸면 앞 조건으로 읽은 목록을 버린다.
 * 그 조건으로 돌아왔을 때 이어 읽은 페이지와 스크롤 위치가 남지 않고 처음부터 다시 불러온다.
 * 목록 조회보다 뒤에 부르고, listKey는 조건을 뺀 키로 컴포넌트 밖에 둔 값을 넘긴다.
 */
export function useForgetPreviousFilters(listKey: QueryKey, filter: object) {
  const queryClient = useQueryClient();
  const filterHash = hashKey([filter]);
  useEffect(() => {
    queryClient.removeQueries({queryKey: listKey, type: 'inactive'});
  }, [queryClient, listKey, filterHash]);
}
