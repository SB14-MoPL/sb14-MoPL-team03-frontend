import {type InfiniteData, useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {
  ChangePasswordRequest,
  CursorResponseUserDto,
  FindUsersQuery,
  UserDto,
  UserLockUpdateRequest,
  UserRoleUpdateRequest,
} from './types';

export function useChangePassword() {
  return useMutation({
    mutationFn: ({userId, ...request}: ChangePasswordRequest & {userId: string}) =>
      client.patch(`/api/users/${userId}/password`, request),
  });
}

/** 관리자의 회원 목록. 최근에 가입한 회원부터 보여준다. */
export function useUsers(keywordLike?: string) {
  return useInfiniteQuery({
    queryKey: ['users', 'list', keywordLike],
    queryFn: async ({pageParam, signal}) => {
      const params: FindUsersQuery = {
        keywordLike,
        ...pageParam,
        limit: 20,
        sortBy: 'createdAt',
        sortDirection: 'DESCENDING',
      };
      return (await client.get<CursorResponseUserDto>('/api/users', {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/**
 * 권한 변경과 잠금은 응답 본문이 없다. 바꾼 값을 목록에 먼저 넣고 다시 불러온다.
 * 다시 불러오지 못해도 바꾸기 전 상태가 남지 않는다.
 */
function useApplyUserChange() {
  const queryClient = useQueryClient();
  return (_data: unknown, {userId, ...change}: Partial<UserDto> & {userId: string}) => {
    queryClient.setQueriesData<InfiniteData<CursorResponseUserDto>>(
      {queryKey: ['users', 'list']},
      list =>
        list && {
          ...list,
          pages: list.pages.map(page => ({
            ...page,
            data: page.data.map(user => (user.id === userId ? {...user, ...change} : user)),
          })),
        },
    );
    return queryClient.invalidateQueries({queryKey: ['users', 'list']});
  };
}

export function useUpdateUserRole() {
  return useMutation({
    mutationFn: ({userId, ...request}: UserRoleUpdateRequest & {userId: string}) =>
      client.patch(`/api/users/${userId}/role`, request),
    onSuccess: useApplyUserChange(),
  });
}

export function useUpdateUserLocked() {
  return useMutation({
    mutationFn: ({userId, ...request}: UserLockUpdateRequest & {userId: string}) =>
      client.patch(`/api/users/${userId}/locked`, request),
    onSuccess: useApplyUserChange(),
  });
}
