import {useInfiniteQuery, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {useAuthStore} from '@/stores/authStore';
import {client, getErrorMessage} from './client';
import {cursorPaging} from './cursor';
import type {
  CursorResponsePlaylistCard,
  FindUserPlaylistsQuery,
  FollowDto,
  FollowRequest,
  UserDto,
  UserProfileDto,
  UserUpdateRequest,
} from './types';

/** 프로필 화면과 팝업이 같은 데이터를 쓴다. 팔로우 상태와 숫자, 시청 중인 작품이 함께 온다. */
export function useProfile(userId: string) {
  return useQuery({
    queryKey: ['profiles', userId],
    queryFn: async ({signal}) => (await client.get<UserProfileDto>(`/api/users/${userId}`, {signal})).data,
  });
}

export function useUserPlaylists(userId: string, relation: FindUserPlaylistsQuery['relation']) {
  return useInfiniteQuery({
    queryKey: ['playlists', 'user', userId, relation],
    queryFn: async ({pageParam, signal}) => {
      const params: FindUserPlaylistsQuery = {relation, ...pageParam, limit: 5, sortDirection: 'DESCENDING'};
      return (await client.get<CursorResponsePlaylistCard>(`/api/users/${userId}/playlists`, {params, signal})).data;
    },
    ...cursorPaging,
  });
}

/** 팔로우하지 않은 회원이면 팔로우하고, 팔로우한 회원이면 해제한다. */
export function useToggleFollow() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({id, myFollowId}: UserProfileDto) => {
      if (myFollowId) await client.delete(`/api/follows/${myFollowId}`);
      else await client.post<FollowDto>('/api/follows', {followeeId: id} satisfies FollowRequest);
    },
    // 응답이 오기 전에 팝업을 닫아도 결과를 알 수 있게 여기서 알린다.
    onSuccess: (_data, {myFollowId}) => toast(myFollowId ? '언팔로우했습니다' : '팔로우했습니다'),
    onError: error => toast.error(getErrorMessage(error)),
    // 다른 탭에서 이미 바꿔 실패했을 때도 지금 상태를 다시 불러온다.
    onSettled: () => queryClient.invalidateQueries({queryKey: ['profiles']}),
  });
}

interface UpdateProfileVariables {
  userId: string;
  /** 바꾸지 않으면 비운다. */
  name?: string;
  image?: File;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({userId, name, image}: UpdateProfileVariables) => {
      const request: UserUpdateRequest = {name};
      const form = new FormData();
      form.append('request', new Blob([JSON.stringify(request)], {type: 'application/json'}));
      if (image) form.append('image', image);
      return (await client.patch<UserDto>(`/api/users/${userId}`, form)).data;
    },
    onMutate: () => useAuthStore.getState().sessionId,
    onSuccess: (user, _variables, sessionId) => {
      if (useAuthStore.getState().sessionId !== sessionId) return;
      useAuthStore.getState().updateUser(user);
      // 이름과 사진은 리뷰, 플레이리스트 등 여러 응답에 들어 있어 모두 다시 불러온다.
      return queryClient.invalidateQueries();
    },
  });
}
