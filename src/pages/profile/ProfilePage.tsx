import {useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router';
import {useProfile} from '@/apis/profiles';
import Avatar from '@/components/Avatar';
import FollowButton from '@/components/FollowButton';
import Button from '@/components/ui/Button';
import {ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
import ProfileEditDialog from './ProfileEditDialog';
import ProfilePlaylists from './ProfilePlaylists';

export default function ProfilePage() {
  const {userId = ''} = useParams();
  // 다른 회원의 프로필로 옮기면 고른 탭과 열린 창을 처음 상태로 되돌린다.
  return <Profile key={userId} userId={userId} />;
}

function Profile({userId}: {userId: string}) {
  const navigate = useNavigate();
  const isMe = useAuthStore(state => state.user?.id === userId);
  const {data: profile, isPending, error, refetch} = useProfile(userId);
  const [isEditing, setIsEditing] = useState(false);

  if (isPending) return <Loading />;
  if (!profile) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <div className='flex flex-col gap-10 px-5 pt-8 pb-28 md:gap-[60px] md:px-10 md:pt-[60px] xl:px-[70px]'>
      <section aria-label='회원 정보' className='flex items-center gap-4 md:gap-6'>
        <Avatar imageUrl={profile.profileImageUrl} className='size-20 md:size-[110px]' />
        <div className='flex min-w-0 flex-col gap-4'>
          <div className='flex flex-wrap items-center gap-x-3.5 gap-y-2.5'>
            <h1 className='text-header1-sb leading-snug wrap-anywhere text-gray-50'>{profile.name}</h1>
            <div className='flex gap-2'>
              {isMe ? (
                <Button variant='secondary' onClick={() => setIsEditing(true)}>
                  수정
                </Button>
              ) : (
                <>
                  <FollowButton profile={profile} />
                  <Button variant='secondary' onClick={() => navigate(`/conversations?userId=${profile.id}`)}>
                    메시지 보내기
                  </Button>
                </>
              )}
            </div>
          </div>
          <p className='flex items-center gap-4 text-body1-m text-gray-300'>
            <span>
              팔로워 <b className='text-title1-sb text-gray-100'>{profile.followerCount}</b>
            </span>
            <span>
              팔로우 <b className='text-title1-sb text-gray-100'>{profile.followingCount}</b>
            </span>
          </p>
          <p className='text-body2-m-140 text-gray-400'>
            {profile.watching ? (
              <>
                지금{' '}
                <Link to={`/contents/${profile.watching.content.id}`} className='font-bold text-gray-100 underline'>
                  {profile.watching.content.title}
                </Link>{' '}
                시청 중
              </>
            ) : (
              '지금 보고 있는 콘텐츠가 없습니다.'
            )}
          </p>
        </div>
      </section>

      <ProfilePlaylists userId={userId} />

      {isMe && isEditing && <ProfileEditDialog profile={profile} onClose={() => setIsEditing(false)} />}
    </div>
  );
}
