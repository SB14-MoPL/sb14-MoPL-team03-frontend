import {useInfiniteQuery, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging, useForgetPreviousFilters} from './cursor';
import type {
  ContentCreateRequest,
  ContentDetailDto,
  ContentDto,
  ContentUpdateRequest,
  CursorResponseContentDto,
  FindContentsQuery,
} from './types';

type ContentsFilter = Pick<FindContentsQuery, 'typeEqual' | 'keywordLike' | 'sortBy' | 'sortDirection'>;

const LIST_KEY = ['contents', 'list'];

export function useContents(filter: ContentsFilter, limit = 18) {
  const query = useInfiniteQuery({
    queryKey: [...LIST_KEY, filter, limit],
    queryFn: async ({pageParam, signal}) => {
      const params: FindContentsQuery = {...filter, ...pageParam, limit};
      return (await client.get<CursorResponseContentDto>('/api/contents', {params, signal})).data;
    },
    ...cursorPaging,
  });
  useForgetPreviousFilters(LIST_KEY, filter);
  return query;
}

export function useContent(contentId: string) {
  return useQuery({
    queryKey: ['contents', 'detail', contentId],
    queryFn: async ({signal}) => (await client.get<ContentDetailDto>(`/api/contents/${contentId}`, {signal})).data,
  });
}

/** 본문은 JSON 파트로, 썸네일은 파일로 보낸다. 썸네일은 고르지 않으면 뺀다. */
function toFormData(request: ContentCreateRequest | ContentUpdateRequest, thumbnail?: File) {
  const form = new FormData();
  form.append('request', new Blob([JSON.stringify(request)], {type: 'application/json'}));
  if (thumbnail) form.append('thumbnail', thumbnail);
  return form;
}

function useInvalidateContents() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({queryKey: ['contents']});
}

export function useCreateContent() {
  return useMutation({
    mutationFn: async ({request, thumbnail}: {request: ContentCreateRequest; thumbnail?: File}) =>
      (await client.post<ContentDto>('/api/contents', toFormData(request, thumbnail))).data,
    onSuccess: useInvalidateContents(),
  });
}

interface UpdateContentVariables {
  contentId: string;
  request: ContentUpdateRequest;
  thumbnail?: File;
}

export function useUpdateContent() {
  return useMutation({
    mutationFn: async ({contentId, request, thumbnail}: UpdateContentVariables) =>
      (await client.patch<ContentDto>(`/api/contents/${contentId}`, toFormData(request, thumbnail))).data,
    onSuccess: useInvalidateContents(),
  });
}

export function useDeleteContent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contentId: string) => client.delete(`/api/contents/${contentId}`),
    onSuccess: (_data, contentId) => {
      // 지운 작품의 상세가 캐시에서 다시 보이지 않게 한다.
      queryClient.removeQueries({queryKey: ['contents', 'detail', contentId]});
      // 플레이리스트, 리뷰, 시청룸도 함께 사라지므로 모든 조회를 다시 불러온다.
      return queryClient.invalidateQueries();
    },
  });
}
