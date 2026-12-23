import * as RadixDialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router';
import logoIcon from '@/assets/icons/logo.svg';
import menuIcon from '@/assets/icons/menu.svg';
import plusIcon from '@/assets/icons/plus.svg';
import {useConversationUpdates} from '@/apis/conversations';
import ContentFormDialog from '@/components/ContentFormDialog';
import {useAuthStore} from '@/stores/authStore';
import {useMembership} from '@/stores/roomStore';
import NavMenu from './NavMenu';
import NotificationPanel from './NotificationPanel';
import PageOutlet from './PageOutlet';
import ProfileMenu from './ProfileMenu';
import PublicChat from './public-chat/PublicChat';

/** 로그인한 뒤 모든 화면이 함께 쓰는 헤더와 메뉴. 좁은 화면에서는 메뉴를 서랍으로 연다. */
export default function AppLayout() {
  const user = useAuthStore(state => state.user);
  useConversationUpdates();
  const membership = useMembership();
  const {key: locationKey, pathname} = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const [isFolded, setIsFolded] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isContentFormOpen, setIsContentFormOpen] = useState(false);

  // 본문은 창이 아니라 main이 스크롤된다. 앞 화면에서 내린 만큼 다음 화면이 내려가 있지 않게 맨 위로 올린다.
  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pathname]);

  // 서랍을 연 채 화면이 넓어지면(md) 닫는다. 넓은 화면에서는 왼쪽 메뉴를 쓴다.
  useEffect(() => {
    if (!isDrawerOpen) return;
    const wide = window.matchMedia('(min-width: 48rem)');
    const close = () => setIsDrawerOpen(false);
    wide.addEventListener('change', close);
    return () => wide.removeEventListener('change', close);
  }, [isDrawerOpen]);

  if (!user) return null;

  return (
    <div className='isolate flex h-dvh flex-col'>
      <header className='flex h-16 shrink-0 items-center justify-between border-b border-gray-800 px-5 md:h-20 md:px-[42px]'>
        <div className='flex items-center gap-5 md:gap-9'>
          <button
            type='button'
            aria-label={isFolded ? '메뉴 펼치기' : '메뉴 접기'}
            onClick={() => setIsFolded(!isFolded)}
            className='max-md:hidden'
          >
            <img src={menuIcon} alt='' className='size-6' />
          </button>
          <button type='button' aria-label='메뉴 열기' onClick={() => setIsDrawerOpen(true)} className='md:hidden'>
            <img src={menuIcon} alt='' className='size-6' />
          </button>
          <Link to='/contents' aria-label='홈'>
            <img src={logoIcon} alt='' className='size-9' />
          </Link>
        </div>
        <div className='flex items-center gap-5 md:gap-9'>
          {user.role === 'ADMIN' && (
            <button
              type='button'
              onClick={() => setIsContentFormOpen(true)}
              className='flex items-center gap-1 rounded-full bg-gray-800/50 px-[18px] py-2.5 text-body2-sb text-gray-300'
            >
              <img src={plusIcon} alt='' className='size-5 p-0.5' />
              <span className='max-md:sr-only'>콘텐츠 등록</span>
            </button>
          )}
          <NotificationPanel />
          <ProfileMenu user={user} />
        </div>
      </header>

      <div className='flex min-h-0 flex-1'>
        <aside
          className={clsx(
            'shrink-0 border-r border-gray-800 p-[30px] max-md:hidden',
            isFolded ? 'w-[119px]' : 'w-[240px]',
          )}
        >
          <NavMenu user={user} isFolded={isFolded} />
        </aside>
        <div className='flex min-w-0 flex-1 flex-col-reverse xl:flex-row'>
          {/* 다른 화면으로 가거나 시청룸에 드나들면 새로 만들어 닫는다. */}
          <PublicChat key={membership?.membershipId ?? locationKey} isInRoom={membership !== null} />
          <main ref={mainRef} className='min-h-0 min-w-0 flex-1 overflow-y-auto'>
            <PageOutlet />
          </main>
        </div>
      </div>

      <RadixDialog.Root open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
        <RadixDialog.Portal>
          <RadixDialog.Overlay className='fixed inset-0 bg-black/70 md:hidden' />
          <RadixDialog.Content
            aria-describedby={undefined}
            className='fixed inset-y-0 left-0 w-[260px] border-r border-gray-800 bg-gray-950 px-5 py-6 md:hidden'
          >
            <RadixDialog.Title className='mb-5 px-3.5 text-title1-b'>메뉴</RadixDialog.Title>
            <NavMenu user={user} onNavigate={() => setIsDrawerOpen(false)} />
          </RadixDialog.Content>
        </RadixDialog.Portal>
      </RadixDialog.Root>

      {isContentFormOpen && <ContentFormDialog onClose={() => setIsContentFormOpen(false)} />}
    </div>
  );
}
