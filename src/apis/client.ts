import axios, {isAxiosError} from 'axios';
import {useAuthStore} from '@/stores/authStore';
import type {ErrorResponse, JwtDto} from './types';

/** 모든 API 요청이 쓰는 axios 인스턴스. XSRF-TOKEN 쿠키는 axios가 X-XSRF-TOKEN 헤더로 옮겨 준다. */
export const client = axios.create();

// 이 요청의 401은 토큰 만료가 아니므로 재발급하지 않는다.
const NO_REFRESH_URLS = ['/api/auth/sign-in', '/api/auth/refresh'];

const getSessionId = () => useAuthStore.getState().sessionId;

client.interceptors.request.use(async config => {
  const {accessToken, sessionId} = useAuthStore.getState();
  config.sessionId = sessionId;
  if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);

  if (config.method !== 'get' && !document.cookie.includes('XSRF-TOKEN=')) {
    await axios.get('/api/auth/csrf-token');
  }
  return config;
});

let refreshing: {sessionId: number; done: Promise<void>} | null = null;

/** 토큰을 재발급한다. 같은 세션의 여러 요청이 동시에 401을 받아도 재발급은 한 번만 보낸다. */
export function refreshSession() {
  const sessionId = getSessionId();
  if (refreshing?.sessionId === sessionId) return refreshing.done;

  const done = client
    .post<JwtDto>('/api/auth/refresh')
    .then(({data}) => {
      // 그사이 로그아웃하거나 다시 로그인했으면 버린다.
      if (getSessionId() === sessionId) useAuthStore.getState().renewSession(data);
    })
    .finally(() => {
      if (refreshing?.done === done) refreshing = null;
    });
  refreshing = {sessionId, done};
  return done;
}

/**
 * 서버가 401로 거절한 토큰을 새 토큰으로 바꾼다. 다시 보내도 되면 true를 돌려준다.
 * sentToken과 sessionId는 거절당한 요청을 보낼 때의 값이다.
 */
export async function renewRejectedToken(sentToken: string | null, sessionId: number | undefined) {
  // 로그인하지 않았거나, 요청을 보낸 뒤 세션이 바뀌었으면 다시 보내지 않는다.
  const isSameSession = () => sessionId === getSessionId();
  if (useAuthStore.getState().status !== 'signedIn' || !isSameSession()) return false;

  // 다른 요청이 그사이 재발급을 끝냈으면 새 토큰으로 다시 보내기만 한다.
  if (sentToken !== useAuthStore.getState().accessToken) return true;
  try {
    await refreshSession();
  } catch (refreshError) {
    // 서버가 재발급을 거절했을 때만 로그아웃한다. 네트워크 오류나 5xx면 로그인 상태를 유지한다.
    const status = isAxiosError(refreshError) ? refreshError.response?.status : undefined;
    if (status && status < 500 && isSameSession()) useAuthStore.getState().clearSession();
    return false;
  }
  return isSameSession();
}

client.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isAxiosError(error) || error.response?.status !== 401 || !error.config) throw error;

  const {config} = error;
  if (NO_REFRESH_URLS.includes(config.url ?? '') || config.isRetry) throw error;

  const sentToken = String(config.headers.get('Authorization') ?? '').replace('Bearer ', '');
  if (!(await renewRejectedToken(sentToken, config.sessionId))) throw error;
  return client({...config, isRetry: true});
});

declare module 'axios' {
  interface AxiosRequestConfig {
    /** 401을 받아 다시 보낸 요청인지. 무한 반복을 막는다. */
    isRetry?: boolean;
    /** 요청을 보낼 때의 세션. 늦게 온 401을 다른 회원의 토큰으로 다시 보내지 않게 한다. */
    sessionId?: number;
  }
}

/** 화면에 보여줄 오류 문구 */
export function getErrorMessage(error: unknown) {
  if (isAxiosError<ErrorResponse>(error)) {
    if (!error.response) return '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.';
    if (error.response.data?.message) return error.response.data.message;
  }
  return '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
}

export function getErrorStatus(error: unknown) {
  return isAxiosError(error) ? error.response?.status : undefined;
}

/** 429 응답의 Retry-After에 적힌 남은 시간(초). 429가 아니거나 값이 없으면 0이다. */
export function getRetryAfterSeconds(error: unknown) {
  if (!isAxiosError(error) || error.response?.status !== 429) return 0;
  return Number(error.response.headers['retry-after']) || 0;
}

/** 입력 검증 오류의 필드별 문구. 예: {email: '...'} */
export function getErrorDetails(error: unknown): Record<string, string> {
  return (isAxiosError<ErrorResponse>(error) && error.response?.data?.details) || {};
}
