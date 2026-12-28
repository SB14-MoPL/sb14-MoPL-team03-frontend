import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useMyPlaylistChange} from '@/apis/playlists';
import type {PlaylistDto} from '@/apis/types';
import Button from '@/components/ui/Button';

/** 구독자 수와 구독 버튼. 자기 플레이리스트는 구독할 수 없어 수만 보여준다. */
export default function PlaylistSubscription({playlist: saved, isMine}: {playlist: PlaylistDto; isMine: boolean}) {
  const {playlist, change} = useMyPlaylistChange(saved);
  const {subscribedByMe, subscriberCount} = playlist;

  const handleSubscribe = () =>
    void change({subscribedByMe: !subscribedByMe})
      .then(() => toast(subscribedByMe ? '구독이 취소되었습니다.' : '구독되었습니다.'))
      .catch((error: unknown) => toast.error(getErrorMessage(error)));

  return (
    <div role='group' aria-label='구독' className='flex flex-wrap items-center gap-x-3 gap-y-2'>
      {!isMine && (
        <Button
          variant={subscribedByMe ? 'secondary' : 'primary'}
          aria-pressed={subscribedByMe}
          onClick={handleSubscribe}
        >
          {subscribedByMe ? '구독 중' : '구독'}
        </Button>
      )}
      <span className='text-body2-m text-gray-200'>구독자 {subscriberCount}명</span>
      {!isMine && (
        <p className='text-body3-m-150 text-gray-400'>
          {subscribedByMe ? '새 영상이 추가되면 알림을 받습니다.' : '구독하면 새 영상이 추가될 때 알림을 받습니다.'}
        </p>
      )}
    </div>
  );
}
