import {useNavigate} from 'react-router';
import {toast} from 'sonner';
import {useSignOut} from '@/apis/auth';
import {getErrorMessage} from '@/apis/client';
import type {UserDto} from '@/apis/types';
import Avatar from '@/components/Avatar';

const MENU_ID = 'profile-menu';
const ITEM = 'rounded-md px-3 py-2.5 text-left text-body3-m text-gray-100 hover:bg-gray-700';

export default function ProfileMenu({user}: {user: UserDto}) {
  const navigate = useNavigate();
  const {mutate: signOut} = useSignOut();

  // 바깥 클릭과 Esc로 닫는 동작은 브라우저의 popover가 처리한다.
  return (
    <>
      <button type='button' popoverTarget={MENU_ID} aria-label='내 메뉴' className='rounded-full'>
        <Avatar imageUrl={user.profileImageUrl} className='size-6' />
      </button>
      <div
        id={MENU_ID}
        popover='auto'
        className='fixed inset-auto top-16 right-5 min-w-30 flex-col rounded-lg border border-gray-700 bg-gray-800 p-1 open:flex md:right-[42px]'
      >
        <button
          type='button'
          popoverTarget={MENU_ID}
          popoverTargetAction='hide'
          onClick={() => navigate(`/profiles/${user.id}`)}
          className={ITEM}
        >
          프로필
        </button>
        <button
          type='button'
          popoverTarget={MENU_ID}
          popoverTargetAction='hide'
          onClick={() => signOut(undefined, {onError: error => toast.error(getErrorMessage(error))})}
          className={ITEM}
        >
          로그아웃
        </button>
      </div>
    </>
  );
}
