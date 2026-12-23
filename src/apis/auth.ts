import {useMutation} from '@tanstack/react-query';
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
  return useMutation({
    // URLSearchParams를 넘기면 axios가 form-urlencoded로 보낸다.
    mutationFn: async ({username, password}: SignInRequest) =>
      (await client.post<JwtDto>('/api/auth/sign-in', new URLSearchParams({username, password}))).data,
    onSuccess: jwt => {
      toast.success('로그인에 성공했습니다'); // 로그인 화면은 곧 사라지므로 여기서 알린다
      useAuthStore.getState().setSession(jwt);
    },
  });
}

export function useSignOut() {
  return useMutation({
    mutationFn: () => client.post('/api/auth/sign-out'),
    onMutate: () => useAuthStore.getState().sessionId,
    onSuccess: (_data, _variables, sessionId) => {
      // 응답을 기다리는 사이 새로 로그인했으면 그 세션은 두고 끝낸다.
      if (useAuthStore.getState().sessionId === sessionId) useAuthStore.getState().clearSession();
    },
  });
}
