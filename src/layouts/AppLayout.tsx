import * as RadixDialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import {useEffect, useState} from 'react';
import {Link} from 'react-router';
import {toast} from 'sonner';
import bellIcon from '@/assets/icons/bell.svg';
import logoIcon from '@/assets/icons/logo.svg';
import menuIcon from '@/assets/icons/menu.svg';
import plusIcon from '@/assets/icons/plus.svg';
import ContentFormDialog from '@/components/ContentFormDialog';
import {useAuthStore} from '@/stores/authStore';
import NavMenu from './NavMenu';
import PageOutlet from './PageOutlet';
import ProfileMenu from './ProfileMenu';

const showComingSoon = () => toast('준비 중인 기능입니다.');

/** 로그인한 뒤 모든 화면이 함께 쓰는 헤더와 메뉴. 좁은 화면에서는 메뉴를 서랍으로 연다. */
export default function AppLayout() {
  const user = useAuthStore(state => state.user);
  const [isFolded, setIsFolded] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isContentFormOpen, setIsContentFormOpen] = useState(false);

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
    <div className='flex h-dvh flex-col'>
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
          <button type='button' aria-label='알림' onClick={showComingSoon}>
            <img src={bellIcon} alt='' className='size-6' />
          </button>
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
        <main className='min-w-0 flex-1 overflow-y-auto'>
          <PageOutlet />
        </main>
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

      <button
        type='button'
        aria-label='공개 채팅 열기'
        onClick={showComingSoon}
        className='fixed bottom-5 left-5 grid size-[62px] place-items-center rounded-full bg-pink-500 shadow-lg shadow-black/60 md:bottom-7 md:left-[30px]'
      >
        <span className='relative h-[21px] w-7 rounded-lg bg-white after:absolute after:-bottom-1.5 after:left-1.5 after:border-t-8 after:border-r-[9px] after:border-t-white after:border-r-transparent' />
      </button>
    </div>
  );
}
