import {useInfiniteQuery, useQuery} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {ContentDetailDto, CursorResponseContentDto, FindContentsQuery} from './types';

type ContentsFilter = Pick<FindContentsQuery, 'typeEqual' | 'keywordLike' | 'sortBy' | 'sortDirection'>;

export function useContents(filter: ContentsFilter) {
  return useInfiniteQuery({
    queryKey: ['contents', 'list', filter],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentsQuery = {...filter, ...pageParam, limit: 18};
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
