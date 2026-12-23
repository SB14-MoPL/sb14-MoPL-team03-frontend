import {useToggleFollow} from '@/apis/profiles';
import type {UserProfileDto} from '@/apis/types';
import Button from '@/components/ui/Button';

/** 프로필 화면과 팝업이 함께 쓴다. */
export default function FollowButton({profile, className}: {profile: UserProfileDto; className?: string}) {
  const {mutate: toggleFollow, isPending} = useToggleFollow();
  const isFollowing = profile.myFollowId !== null;

  return (
    <Button
      variant={isFollowing ? 'secondary' : 'primary'}
      aria-pressed={isFollowing}
      disabled={isPending}
      onClick={() => toggleFollow(profile)}
      className={className}
    >
      {isFollowing ? '팔로잉' : '팔로우'}
    </Button>
  );
}
