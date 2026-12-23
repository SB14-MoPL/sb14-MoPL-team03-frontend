import {Navigate, Route, Routes} from 'react-router';
import {Toaster} from 'sonner';
import AppLayout from '@/layouts/AppLayout';
import AuthLayout from '@/layouts/AuthLayout';
import {GuestOnly, RequireAdmin, RequireAuth} from '@/layouts/guards';
import ComingSoonPage from '@/pages/ComingSoonPage';
import NotFoundPage from '@/pages/NotFoundPage';
import SignInPage from '@/pages/auth/SignInPage';
import SignUpPage from '@/pages/auth/SignUpPage';
import ContentDetailPage from '@/pages/content-detail/ContentDetailPage';
import ContentsPage from '@/pages/contents/ContentsPage';
import PlaylistDetailPage from '@/pages/playlist-detail/PlaylistDetailPage';
import PlaylistsPage from '@/pages/playlists/PlaylistsPage';
import ProfilePage from '@/pages/profile/ProfilePage';
import RoomPage from '@/pages/room/RoomPage';
import {useRealtimeConnection} from '@/realtime/hooks';

export default function App() {
  useRealtimeConnection();
  return (
    <>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route element={<AuthLayout />}>
            <Route path='/sign-in' element={<SignInPage />} />
            <Route path='/sign-up' element={<SignUpPage />} />
            <Route path='/reset-password' element={<ComingSoonPage title='비밀번호 초기화' />} />
          </Route>
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AuthLayout />}>
            <Route path='/change-password' element={<ComingSoonPage title='새 비밀번호 정하기' />} />
          </Route>
          <Route element={<AppLayout />}>
            <Route path='/' element={<Navigate to='/contents' replace />} />
            <Route path='/contents' element={<ContentsPage />} />
            <Route path='/contents/:contentId' element={<ContentDetailPage />} />
            <Route path='/playlists' element={<PlaylistsPage />} />
            <Route path='/playlists/:playlistId' element={<PlaylistDetailPage />} />
            <Route path='/rooms/:roomId' element={<RoomPage />} />
            <Route path='/profiles/:userId' element={<ProfilePage />} />
            <Route path='/conversations' element={<ComingSoonPage title='메시지' />} />
            <Route path='/conversations/:conversationId' element={<ComingSoonPage title='메시지' />} />
            <Route element={<RequireAdmin />}>
              <Route path='/admin/users' element={<ComingSoonPage title='사용자 관리' />} />
            </Route>
          </Route>
        </Route>

        <Route path='*' element={<NotFoundPage />} />
      </Routes>
      <Toaster
        theme='dark'
        position='top-center'
        toastOptions={{className: 'border-gray-700! bg-gray-900! text-body2-m! text-white!'}}
      />
    </>
  );
}
