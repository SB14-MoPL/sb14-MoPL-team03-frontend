import {Navigate, Route, Routes} from 'react-router';
import {Toaster} from 'sonner';
import AppLayout from '@/layouts/AppLayout';
import AuthLayout from '@/layouts/AuthLayout';
import {GuestOnly, RequireAdmin, RequireAuth} from '@/layouts/guards';
import ComingSoonPage from '@/pages/ComingSoonPage';
import NotFoundPage from '@/pages/NotFoundPage';
import AdminUsersPage from '@/pages/admin-users/AdminUsersPage';
import ChangePasswordPage from '@/pages/auth/ChangePasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import SignInPage from '@/pages/auth/SignInPage';
import SignUpPage from '@/pages/auth/SignUpPage';
import ContentDetailPage from '@/pages/content-detail/ContentDetailPage';
import ContentsPage from '@/pages/contents/ContentsPage';
import ConversationsPage from '@/pages/conversations/ConversationsPage';
import PlaylistDetailPage from '@/pages/playlist-detail/PlaylistDetailPage';
import PlaylistsPage from '@/pages/playlists/PlaylistsPage';
import ProfilePage from '@/pages/profile/ProfilePage';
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
            <Route path='/reset-password' element={<ResetPasswordPage />} />
          </Route>
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AuthLayout />}>
            <Route path='/change-password' element={<ChangePasswordPage />} />
          </Route>
          <Route element={<AppLayout />}>
            <Route path='/' element={<Navigate to='/contents' replace />} />
            <Route path='/contents' element={<ContentsPage />} />
            <Route path='/contents/:contentId' element={<ContentDetailPage />} />
            <Route path='/playlists' element={<PlaylistsPage />} />
            <Route path='/playlists/:playlistId' element={<PlaylistDetailPage />} />
            <Route path='/rooms/:roomId' element={<ComingSoonPage title='시청룸' />} />
            <Route path='/profiles/:userId' element={<ProfilePage />} />
            <Route path='/conversations/:conversationId?' element={<ConversationsPage />} />
            <Route element={<RequireAdmin />}>
              <Route path='/admin/users' element={<AdminUsersPage />} />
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
