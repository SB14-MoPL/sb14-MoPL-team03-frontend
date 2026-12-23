import type {RoomState} from '@/apis/types';
import Avatar from '@/components/Avatar';
import ProfilePopup from '@/components/ProfilePopup';
import {useAuthStore} from '@/stores/authStore';

/** 참여자 전원. 정해진 높이 안에서 스크롤한다. */
export default function MemberList({state: {members}}: {state: RoomState}) {
  const myId = useAuthStore(state => state.user?.id);
  return (
    <section aria-label='참여자' className='shrink-0 border-b border-gray-800 px-5 pt-[22px] pb-3 lg:px-[26px]'>
      <h2 className='text-body3-b text-gray-300'>참여자 {members.length}명</h2>
      <ul className='mt-1.5 max-h-[205px] overflow-y-auto'>
        {members.map(({user, role, state}) => (
          <li key={user.userId} className='flex items-center gap-1.5 py-1.5 text-body3-m-150 text-gray-300'>
            <ProfilePopup user={user} className='flex min-w-0 items-center gap-1.5'>
              <Avatar imageUrl={user.profileImageUrl} className='size-[18px]' />
              <span className='truncate'>{user.name}</span>
            </ProfilePopup>
            {user.userId === myId && '(나)'}
            {role === 'HOST' && (
              <span className='ml-auto shrink-0 text-pink-400'>방장{state === 'WAITING' && ' · 재접속 대기'}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
