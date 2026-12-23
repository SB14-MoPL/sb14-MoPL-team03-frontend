import {Fragment} from 'react';
import {Navigate, Outlet} from 'react-router';
import {Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';

/** 로그인해야 볼 수 있는 화면 */
export function RequireAuth() {
  const status = useAuthStore(state => state.status);
  const sessionId = useAuthStore(state => state.sessionId);
  if (status === 'checking') return <Loading />;
  if (status === 'guest') return <Navigate to='/sign-in' replace />;
  // 다른 탭에서 계정이 바뀌면 화면을 새로 만들어 앞 회원의 데이터와 입력을 남기지 않는다.
  return (
    <Fragment key={sessionId}>
      <Outlet />
    </Fragment>
  );
}

/** 관리자만 볼 수 있는 화면. RequireAuth 안에서 쓴다. */
export function RequireAdmin() {
  const isAdmin = useAuthStore(state => state.user?.role === 'ADMIN');
  return isAdmin ? <Outlet /> : <Navigate to='/contents' replace />;
}

/** 로그인하지 않았을 때만 볼 수 있는 화면. 로그인에 성공하면 여기서 다음 화면으로 보낸다. */
export function GuestOnly() {
  const status = useAuthStore(state => state.status);
  const temporaryPasswordUsed = useAuthStore(state => state.temporaryPasswordUsed);
  if (status === 'checking') return <Loading />;
  if (status === 'guest') return <Outlet />;
  return <Navigate to={temporaryPasswordUsed ? '/change-password' : '/contents'} replace />;
}
