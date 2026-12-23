import {useInfiniteQuery, useQuery} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {ContentDetailDto, CursorResponseContentDto, FindContentsQuery} from './types';

type ContentsFilter = Pick<FindContentsQuery, 'typeEqual' | 'keywordLike' | 'sortBy' | 'sortDirection'>;

export function useContents(filter: ContentsFilter, limit = 18) {
  return useInfiniteQuery({
    queryKey: ['contents', 'list', filter, limit],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentsQuery = {...filter, ...pageParam, limit};
      return (await client.get<CursorResponseContentDto>('/api/contents', {params, signal})).data;
    },
    ...cursorPaging,
  });
}

export function useContent(contentId: string) {
  return useQuery({
    queryKey: ['contents', 'detail', contentId],
    queryFn: async ({signal}) => (await client.get<ContentDetailDto>(`/api/contents/${contentId}`, {signal})).data,
  });
}
