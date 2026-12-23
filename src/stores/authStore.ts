import {create} from 'zustand';
import type {JwtDto, UserDto} from '@/apis/types';

interface AuthState {
  /** checking: 앱을 연 직후 토큰 재발급으로 로그인 상태를 확인하는 중 */
  status: 'checking' | 'guest' | 'signedIn';
  user: UserDto | null;
  /** 액세스 토큰은 메모리에만 둔다. 새로고침하면 REFRESH_TOKEN 쿠키로 다시 받는다. */
  accessToken: string | null;
  temporaryPasswordUsed: boolean;
  setSession: (jwt: JwtDto) => void;
  clearSession: () => void;
}

const GUEST = {status: 'guest', user: null, accessToken: null, temporaryPasswordUsed: false} as const;

export const useAuthStore = create<AuthState>(set => ({
  ...GUEST,
  status: 'checking',
  setSession: ({userDto, accessToken, temporaryPasswordUsed}) =>
    set({status: 'signedIn', user: userDto, accessToken, temporaryPasswordUsed}),
  clearSession: () => set(GUEST),
}));
