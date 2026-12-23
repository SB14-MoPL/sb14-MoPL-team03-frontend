import {useMutation, useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {useAuthStore} from '@/stores/authStore';
import {client} from './client';
import type {JwtDto, SignInRequest, UserCreateRequest, UserDto} from './types';

export function useSignUp() {
  return useMutation({
    mutationFn: async (request: UserCreateRequest) => (await client.post<UserDto>('/api/users', request)).data,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    // URLSearchParams를 넘기면 axios가 form-urlencoded로 보낸다.
    mutationFn: async ({username, password}: SignInRequest) =>
      (await client.post<JwtDto>('/api/auth/sign-in', new URLSearchParams({username, password}))).data,
    onSuccess: jwt => {
      queryClient.removeQueries(); // 앞서 로그인한 회원의 데이터를 지운다
      toast.success('로그인에 성공했습니다'); // 로그인 화면은 곧 사라지므로 여기서 알린다
      useAuthStore.getState().setSession(jwt);
    },
  });
}

export function useSignOut() {
  return useMutation({
    mutationFn: () => client.post('/api/auth/sign-out'),
    onSuccess: () => useAuthStore.getState().clearSession(),
  });
}
