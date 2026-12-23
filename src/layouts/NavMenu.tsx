import clsx from 'clsx';
import {NavLink} from 'react-router';
import contentsIcon from '@/assets/icons/contents.svg';
import messageIcon from '@/assets/icons/message.svg';
import playlistIcon from '@/assets/icons/playlist.svg';
import profileIcon from '@/assets/icons/profile.svg';
import settingsIcon from '@/assets/icons/settings.svg';
import type {UserDto} from '@/apis/types';

interface NavMenuProps {
  user: UserDto;
  isFolded?: boolean;
  onNavigate?: () => void;
}

export default function NavMenu({user, isFolded = false, onNavigate}: NavMenuProps) {
  const items = [
    {to: '/contents', label: '콘텐츠 같이 보기', icon: contentsIcon},
    {to: '/playlists', label: '플레이리스트', icon: playlistIcon},
    {to: `/profiles/${user.id}`, label: '프로필', icon: profileIcon},
    {to: '/conversations', label: '메시지', icon: messageIcon},
    ...(user.role === 'ADMIN' ? [{to: '/admin/users', label: '사용자 관리', icon: settingsIcon}] : []),
  ];

  return (
    <nav aria-label='주 메뉴' className='flex flex-col gap-2'>
      {items.map(({to, label, icon}) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          aria-label={label}
          className={({isActive}) =>
            clsx(
              'flex items-center gap-2 rounded-full px-3.5 py-3 text-body3-b whitespace-nowrap',
              isActive ? 'bg-gray-800 text-white' : 'text-gray-300 hover:bg-gray-800/30',
            )
          }
        >
          <img src={icon} alt='' className='size-[30px] shrink-0 p-0.5' />
          {!isFolded && label}
        </NavLink>
      ))}
    </nav>
  );
}
