import {useInfiniteQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {client} from './client';
import {cursorPaging} from './cursor';
import type {
  ChangePasswordRequest,
  CursorResponseUserDto,
  FindUsersQuery,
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

/** 권한 변경과 잠금은 응답 본문이 없으므로 목록을 다시 불러온다. */
function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({queryKey: ['users', 'list']});
}

export function useUpdateUserRole() {
  return useMutation({
    mutationFn: ({userId, ...request}: UserRoleUpdateRequest & {userId: string}) =>
      client.patch(`/api/users/${userId}/role`, request),
    onSuccess: useInvalidateUsers(),
  });
}

export function useUpdateUserLocked() {
  return useMutation({
    mutationFn: ({userId, ...request}: UserLockUpdateRequest & {userId: string}) =>
      client.patch(`/api/users/${userId}/locked`, request),
    onSuccess: useInvalidateUsers(),
  });
}
