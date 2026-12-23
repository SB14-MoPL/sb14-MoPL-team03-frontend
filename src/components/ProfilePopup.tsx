import * as RadixDialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import {type CSSProperties, type MouseEvent, type ReactNode, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {useProfile} from '@/apis/profiles';
import type {UserSummary} from '@/apis/types';
import Avatar from '@/components/Avatar';
import FollowButton from '@/components/FollowButton';
import Button from '@/components/ui/Button';
import {ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';

const WIDTH = 300;
const GAP = 8;
const MARGIN = 10;

/** 누른 자리의 아래와 위 중 넓은 쪽에 붙인다. */
function placeBeside(trigger: HTMLElement): CSSProperties {
  const {left, top, bottom} = trigger.getBoundingClientRect();
  const spaceBelow = window.innerHeight - bottom;
  const isBelow = spaceBelow >= top;
  return {
    width: WIDTH,
    left: `max(${MARGIN}px, min(${left}px, 100vw - ${WIDTH + MARGIN}px))`,
    maxHeight: (isBelow ? spaceBelow : top) - GAP - MARGIN,
    ...(isBelow ? {top: bottom + GAP} : {bottom: window.innerHeight - top + GAP}),
  };
}

interface ProfilePopupProps {
  user: UserSummary;
  className?: string;
  /** 누를 이름이나 사진 */
  children: ReactNode;
}

/** 회원의 이름이나 사진을 감싸면, 눌렀을 때 그 자리에 프로필 팝업을 띄운다. 링크나 버튼 안에는 넣지 않는다. */
export default function ProfilePopup({user, className, children}: ProfilePopupProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>();

  return (
    <RadixDialog.Root open={isOpen} onOpenChange={setIsOpen}>
      <RadixDialog.Trigger
        aria-label={`${user.name} 프로필`}
        onClick={(event: MouseEvent<HTMLElement>) => setPosition(placeBeside(event.currentTarget))}
        className={clsx('underline-offset-3 hover:text-gray-50 hover:underline', className)}
      >
        {children}
      </RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className='fixed inset-0' />
        <RadixDialog.Content
          aria-describedby={undefined}
          style={position}
          className='fixed flex flex-col gap-3.5 overflow-y-auto rounded-2xl border border-gray-700 bg-gray-900 p-[18px] shadow-xl shadow-black/80 focus:outline-none'
        >
          <PopupBody user={user} onClose={() => setIsOpen(false)} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

function PopupBody({user, onClose}: {user: UserSummary; onClose: () => void}) {
  const navigate = useNavigate();
  const isMe = useAuthStore(state => state.user?.id === user.userId);
  const {data: profile, isPending, error, refetch} = useProfile(user.userId);
  const {name, profileImageUrl} = profile ?? user;
  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <>
      <div className='flex items-center gap-3'>
        <Avatar imageUrl={profileImageUrl} className='size-14' />
        <div className='min-w-0 flex-1'>
          <RadixDialog.Title className='text-title1-sb leading-snug wrap-anywhere text-gray-50'>
            {name}
            {isMe && ' (나)'}
          </RadixDialog.Title>
          {profile && (
            <p className='text-body3-m-150 text-gray-400'>
              팔로워 {profile.followerCount} ∙ 팔로우 {profile.followingCount}
              <br />
              플레이리스트 {profile.playlistCount}
            </p>
          )}
        </div>
      </div>
      {isPending ? (
        <Loading />
      ) : profile ? (
        <>
          <p className='text-body3-m-150 text-gray-400'>
            {profile.watching ? (
              <>
                지금{' '}
                <Link
                  to={`/contents/${profile.watching.content.id}`}
                  onClick={onClose}
                  className='font-bold text-gray-100 underline'
                >
                  {profile.watching.content.title}
                </Link>{' '}
                시청 중
              </>
            ) : (
              '지금 보고 있는 콘텐츠가 없습니다.'
            )}
          </p>
          <div className='grid grid-cols-2 gap-2'>
            {!isMe && (
              <>
                <FollowButton profile={profile} />
                <Button variant='secondary' onClick={() => goTo(`/conversations?userId=${profile.id}`)}>
                  메시지
                </Button>
              </>
            )}
            <Button variant='secondary' className='col-span-2' onClick={() => goTo(`/profiles/${profile.id}`)}>
              프로필 보기
            </Button>
          </div>
        </>
      ) : (
        <ErrorState error={error} onRetry={() => void refetch()} />
      )}
    </>
  );
}
