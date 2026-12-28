import {isAxiosError} from 'axios';
import {useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useDeletePlaylist, usePlaylist} from '@/apis/playlists';
import type {PlaylistDto} from '@/apis/types';
import Avatar from '@/components/Avatar';
import OptionsMenu from '@/components/OptionsMenu';
import ProfilePopup from '@/components/ProfilePopup';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
import CommentSection from './CommentSection';
import EditPlaylistDialog from './EditPlaylistDialog';
import PlaylistReactions from './PlaylistReactions';
import PlaylistSubscription from './PlaylistSubscription';
import VideoSection from './VideoSection';

export default function PlaylistDetailPage() {
  const {playlistId = ''} = useParams();
  const {data: playlist, isPending, error, refetch, dataUpdatedAt} = usePlaylist(playlistId);

  if (isPending) return <Loading />;
  // 보는 사이에 삭제됐으면 받아 둔 내용을 계속 보여주지 않는다.
  const isDeleted = isAxiosError(error) && error.response?.status === 404;
  if (!playlist || isDeleted) return <ErrorState error={error} onRetry={() => void refetch()} />;

  // 다른 플레이리스트로 바로 이동하면 열어 둔 창과 플레이어를 닫는다.
  return <PlaylistDetail key={playlist.id} playlist={playlist} updatedAt={dataUpdatedAt} />;
}

function PlaylistDetail({playlist, updatedAt}: {playlist: PlaylistDto; updatedAt: number}) {
  const navigate = useNavigate();
  const user = useAuthStore(state => state.user);
  const deletePlaylist = useDeletePlaylist(playlist.id);
  const [dialog, setDialog] = useState<'edit' | 'delete'>();
  const closeDialog = () => setDialog(undefined);
  const isMine = playlist.owner.userId === user?.id;
  const canEdit = isMine || user?.role === 'ADMIN';

  const handleDelete = () =>
    deletePlaylist.mutate(undefined, {
      onSuccess: () => {
        toast('플레이리스트가 삭제되었습니다.');
        void navigate('/playlists', {replace: true});
      },
      onError: error => {
        toast.error(getErrorMessage(error));
        closeDialog();
      },
    });

  // 플레이어가 떠 있으면 가린 아래쪽 내용까지 스크롤할 수 있게 여백을 늘린다.
  return (
    <div className='px-5 pt-6 pb-28 has-data-video-preview:pb-[380px] md:px-10 md:pt-10 xl:px-[70px]'>
      <div className='flex items-start justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-4'>
          <ProfilePopup
            user={playlist.owner}
            className='flex items-center gap-1.5 self-start text-body2-m text-gray-300'
          >
            <Avatar imageUrl={playlist.owner.profileImageUrl} className='size-5' />
            {playlist.owner.name}
          </ProfilePopup>
          <h1 className='text-header1-sb leading-snug wrap-anywhere'>{playlist.title}</h1>
          <PlaylistSubscription playlist={playlist} isMine={isMine} />
          <p className='text-body2-m-140 text-gray-400'>
            연결 작품{' '}
            <Link to={`/contents/${playlist.contentId}`} className='font-bold text-gray-100 underline'>
              {playlist.content.title}
            </Link>
          </p>
        </div>
        <div className='flex shrink-0 flex-col items-end gap-4'>
          {canEdit && (
            <OptionsMenu
              title={playlist.title}
              className='relative'
              onEdit={() => setDialog('edit')}
              onDelete={() => setDialog('delete')}
            />
          )}
          <PlaylistReactions playlist={playlist} />
        </div>
      </div>
      <p className='mt-6 mb-10 rounded-2xl border border-gray-900 bg-gray-800/40 px-5 py-6 text-body2-m-140 wrap-anywhere whitespace-pre-wrap text-gray-100 md:px-[30px]'>
        {playlist.description}
      </p>

      <VideoSection playlist={playlist} updatedAt={updatedAt} canEdit={canEdit} />
      <div className='mt-11'>
        <CommentSection playlistId={playlist.id} />
      </div>

      {dialog === 'edit' && <EditPlaylistDialog playlist={playlist} onClose={closeDialog} />}
      {dialog === 'delete' && (
        <ConfirmDialog
          title='플레이리스트를 삭제할까요?'
          description={`"${playlist.title}"의 영상과 댓글도 함께 보이지 않게 됩니다.`}
          confirmLabel='삭제'
          isPending={deletePlaylist.isPending}
          onConfirm={handleDelete}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
