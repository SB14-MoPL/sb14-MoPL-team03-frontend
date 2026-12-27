import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useMyPlaylistChange} from '@/apis/playlists';
import type {PlaylistDto, ReactionKind} from '@/apis/types';
import Button from '@/components/ui/Button';

/** 좋아요와 싫어요. 하나만 고를 수 있고 다시 누르면 취소된다. */
export default function PlaylistReactions({playlist: saved}: {playlist: PlaylistDto}) {
  const {playlist, change} = useMyPlaylistChange(saved);

  const renderReaction = (kind: ReactionKind, label: string, count: number) => {
    const isOn = playlist.myReaction?.kind === kind;
    return (
      <Button
        variant={isOn ? 'primary' : 'secondary'}
        aria-pressed={isOn}
        onClick={() =>
          void change({myReaction: isOn ? null : kind}).catch((error: unknown) => toast.error(getErrorMessage(error)))
        }
      >
        {label} {count}
      </Button>
    );
  };

  return (
    <div role='group' aria-label='반응' className='flex items-center gap-2'>
      {renderReaction('LIKE', '좋아요', playlist.likeCount)}
      {renderReaction('DISLIKE', '싫어요', playlist.dislikeCount)}
    </div>
  );
}
