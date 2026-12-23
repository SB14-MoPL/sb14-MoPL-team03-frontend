import {useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {
  CursorResponseReviewDto,
  FindReviewsQuery,
  ReviewCreateRequest,
  ReviewDto,
  ReviewUpdateRequest,
} from './types';

export function useReviews(contentId: string) {
  return useInfiniteQuery({
    queryKey: ['reviews', contentId],
    queryFn: async ({pageParam, signal}) => {
      const params: FindReviewsQuery = {
        contentId,
        ...pageParam,
        limit: 5,
        sortBy: 'createdAt',
        sortDirection: 'DESCENDING',
      };
      return (await client.get<CursorResponseReviewDto>('/api/reviews', {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/** 리뷰가 바뀌면 리뷰 목록과 작품의 평점, 리뷰 수, 내 리뷰를 다시 불러온다. */
function useInvalidateReviews() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({queryKey: ['reviews']}),
      queryClient.invalidateQueries({queryKey: ['contents']}),
    ]);
}

export function useCreateReview() {
  return useMutation({
    mutationFn: async (request: ReviewCreateRequest) => (await client.post<ReviewDto>('/api/reviews', request)).data,
    onSuccess: useInvalidateReviews(),
  });
}

export function useUpdateReview() {
  return useMutation({
    mutationFn: async ({reviewId, ...request}: ReviewUpdateRequest & {reviewId: string}) =>
      (await client.patch<ReviewDto>(`/api/reviews/${reviewId}`, request)).data,
    onSuccess: useInvalidateReviews(),
  });
}

export function useDeleteReview() {
  return useMutation({
    mutationFn: (reviewId: string) => client.delete(`/api/reviews/${reviewId}`),
    onSuccess: useInvalidateReviews(),
  });
}
