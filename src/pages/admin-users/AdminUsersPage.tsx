import clsx from 'clsx';
import {useState} from 'react';
import type {UserDto} from '@/apis/types';
import {useUsers} from '@/apis/users';
import lockIcon from '@/assets/icons/lock.svg';
import unlockIcon from '@/assets/icons/unlock.svg';
import ProfilePopup from '@/components/ProfilePopup';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
import {LockDialog, RoleDialog} from './UserDialogs';

const dateFormat = new Intl.DateTimeFormat('ko-KR', {year: 'numeric', month: '2-digit', day: '2-digit'});

export default function AdminUsersPage() {
  const myId = useAuthStore(state => state.user?.id);
  const [keyword, setKeyword] = useState('');
  const query = useUsers(keyword || undefined);
  const users = query.data?.pages.flatMap(page => page.data) ?? [];
  const [dialog, setDialog] = useState<{name: 'lock' | 'role'; user: UserDto} | null>(null);
  const closeDialog = () => setDialog(null);

  return (
    <div className='flex h-full flex-col gap-6 px-5 pt-6 md:px-10 md:pt-10 xl:px-[70px]'>
      <h1 className='text-header1-b'>사용자 관리</h1>
      <SearchInput label='Name, Email,etc...' onSearch={setKeyword} />

      {query.isPending ? (
        <Loading />
      ) : users.length > 0 ? (
        <InfiniteScroll query={query} className='min-h-0 flex-1 pb-24'>
          <table className='w-full min-w-[640px] text-left text-body3-m text-gray-100'>
            <thead className='sticky top-0 bg-background text-gray-400'>
              <tr className='border-b border-gray-800 *:px-2 *:py-3 *:font-medium'>
                <th scope='col'>이름</th>
                <th scope='col'>이메일</th>
                <th scope='col'>가입일</th>
                <th scope='col'>계정 잠금</th>
                <th scope='col'>ADMIN</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <UserRow
                  key={user.id}
                  user={user}
                  isMe={user.id === myId}
                  onLockClick={() => setDialog({name: 'lock', user})}
                  onRoleClick={() => setDialog({name: 'role', user})}
                />
              ))}
            </tbody>
          </table>
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>사용자가 없습니다</Empty>
      )}

      {dialog?.name === 'lock' && <LockDialog user={dialog.user} onClose={closeDialog} />}
      {dialog?.name === 'role' && <RoleDialog user={dialog.user} onClose={closeDialog} />}
    </div>
  );
}

interface UserRowProps {
  user: UserDto;
  /** 자기 자신의 잠금과 권한은 바꿀 수 없다. */
  isMe: boolean;
  onLockClick: () => void;
  onRoleClick: () => void;
}

function UserRow({user, isMe, onLockClick, onRoleClick}: UserRowProps) {
  const isAdmin = user.role === 'ADMIN';
  const lockLabel = user.locked ? '해제' : '잠금';
  return (
    <tr className='border-b border-gray-800 *:px-2 *:py-2.5'>
      <td>
        <ProfilePopup user={{userId: user.id, name: user.name, profileImageUrl: user.profileImageUrl}}>
          {user.name}
        </ProfilePopup>
      </td>
      <td className='break-all'>{user.email}</td>
      <td className='whitespace-nowrap tabular-nums'>{dateFormat.format(new Date(user.createdAt))}</td>
      <td>
        <button
          type='button'
          aria-label={`${user.name} 계정 ${lockLabel}`}
          disabled={isMe}
          onClick={onLockClick}
          className={clsx(
            'flex h-[34px] items-center gap-1 rounded-lg px-3 text-body3-b whitespace-nowrap disabled:opacity-40',
            user.locked ? 'bg-pink-500 text-white' : 'bg-gray-800 text-gray-200 enabled:hover:bg-gray-700',
          )}
        >
          <img src={user.locked ? unlockIcon : lockIcon} alt='' className='size-4' />
          {lockLabel}
        </button>
      </td>
      <td>
        <button
          type='button'
          role='switch'
          aria-checked={isAdmin}
          aria-label={`${user.name} 관리자 권한`}
          disabled={isMe}
          onClick={onRoleClick}
          className={clsx(
            'flex h-[25px] w-[50px] items-center rounded-full border border-white/10 px-[3px] transition-colors disabled:opacity-40',
            isAdmin ? 'bg-pink-600' : 'bg-gray-800',
          )}
        >
          <span
            className={clsx(
              'size-[17px] rounded-full bg-gray-300 transition-transform',
              isAdmin && 'translate-x-[25px]',
            )}
          />
        </button>
      </td>
    </tr>
  );
}
