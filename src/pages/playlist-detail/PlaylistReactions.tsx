import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useMyPlaylistChange} from '@/apis/playlists';
import type {PlaylistDto, ReactionKind} from '@/apis/types';
import Button from '@/components/ui/Button';

const showError = (error: unknown) => toast.error(getErrorMessage(error));

/** 좋아요, 싫어요, 구독. 자기 플레이리스트에는 구독 버튼이 없다. */
export default function PlaylistReactions({playlist: saved, isMine}: {playlist: PlaylistDto; isMine: boolean}) {
  const {playlist, change} = useMyPlaylistChange(saved);
  const {subscribedByMe} = playlist;

  const renderReaction = (kind: ReactionKind, label: string, count: number) => {
    const isOn = playlist.myReaction?.kind === kind;
    return (
      <Button
        variant={isOn ? 'primary' : 'secondary'}
        aria-pressed={isOn}
        onClick={() => void change({myReaction: isOn ? null : kind}).catch(showError)}
      >
        {label} {count}
      </Button>
    );
  };

  const handleSubscribe = () =>
    void change({subscribedByMe: !subscribedByMe})
      .then(() => toast(subscribedByMe ? '구독이 취소되었습니다.' : '구독되었습니다.'))
      .catch(showError);

  return (
    <>
      {renderReaction('LIKE', '좋아요', playlist.likeCount)}
      {renderReaction('DISLIKE', '싫어요', playlist.dislikeCount)}
      <span className='mx-1.5 text-body2-m text-gray-200'>구독자 {playlist.subscriberCount}명</span>
      {!isMine && (
        <Button
          variant={subscribedByMe ? 'secondary' : 'primary'}
          aria-pressed={subscribedByMe}
          onClick={handleSubscribe}
        >
          {subscribedByMe ? '구독 중' : '구독'}
        </Button>
      )}
    </>
  );
}
