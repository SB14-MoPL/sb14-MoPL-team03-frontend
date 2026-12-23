import {create} from 'zustand';
import type {JwtDto, UserDto} from '@/apis/types';

interface AuthState {
  /** checking: 앱을 연 직후 토큰 재발급으로 로그인 상태를 확인하는 중 */
  status: 'checking' | 'guest' | 'signedIn';
  user: UserDto | null;
  /** 액세스 토큰은 메모리에만 둔다. 새로고침하면 REFRESH_TOKEN 쿠키로 다시 받는다. */
  accessToken: string | null;
  /** 임시 비밀번호로 로그인하고 아직 새 비밀번호 화면을 끝내지 않았는지 */
  temporaryPasswordUsed: boolean;
  /** 로그인, 로그아웃, 만료, 회원 변경 때마다 바뀐다. 늦게 온 응답이 지금 세션의 것인지 이 값으로 가린다. */
  sessionId: number;
  /** 새로 로그인한다. */
  setSession: (jwt: JwtDto) => void;
  /** 토큰을 재발급받았다. 같은 회원이면 세션이 이어진다. */
  renewSession: (jwt: JwtDto) => void;
  /** 내 이름이나 사진을 바꿨다. */
  updateUser: (user: UserDto) => void;
  /** 새 비밀번호를 정했거나 나중에 하기로 넘겼다. */
  closeTemporaryPassword: () => void;
  clearSession: () => void;
}

const GUEST = {status: 'guest', user: null, accessToken: null, temporaryPasswordUsed: false} as const;

const signedIn = ({userDto, accessToken, temporaryPasswordUsed}: JwtDto) =>
  ({status: 'signedIn', user: userDto, accessToken, temporaryPasswordUsed}) as const;

export const useAuthStore = create<AuthState>(set => ({
  ...GUEST,
  status: 'checking',
  sessionId: 0,
  setSession: jwt => set(({sessionId}) => ({...signedIn(jwt), sessionId: sessionId + 1})),
  renewSession: jwt =>
    set(({sessionId, user}) => ({
      ...signedIn(jwt),
      sessionId: user?.id === jwt.userDto.id ? sessionId : sessionId + 1,
    })),
  updateUser: user => set({user}),
  closeTemporaryPassword: () => set({temporaryPasswordUsed: false}),
  clearSession: () => set(({sessionId}) => ({...GUEST, sessionId: sessionId + 1})),
}));
