import * as RadixDialog from '@radix-ui/react-dialog';
import {useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useNotifications} from '@/apis/notifications';
import type {NotificationDto} from '@/apis/types';
import bellIcon from '@/assets/icons/bell.svg';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';

function formatTimeAgo(date: string) {
  const minutes = Math.floor((Date.now() - Date.parse(date)) / 60_000);
  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / 1440)}일 전`;
}

/** 헤더의 종 모양 버튼과 오른쪽에 열리는 알림함 */
export default function NotificationPanel() {
  const {query, openInbox} = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const firstPage = query.data?.pages[0];
  const notifications = query.data?.pages.flatMap(page => page.data) ?? [];
  const unreadCount = firstPage?.unreadCount ?? 0;

  // 여는 때까지 온 알림만 읽음으로 바꾼다. 그 뒤에 온 알림은 다시 열 때까지 안 읽음으로 남는다.
  const loadAndRead = () => openInbox(undefined, {onError: error => toast.error(getErrorMessage(error))});
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) loadAndRead();
  };

  return (
    <RadixDialog.Root open={isOpen} onOpenChange={handleOpenChange} modal={false}>
      <RadixDialog.Trigger
        aria-label={unreadCount > 0 ? `알림, 안 읽음 ${unreadCount}개` : '알림'}
        className='relative size-6'
      >
        <img src={bellIcon} alt='' className='size-6' />
        {unreadCount > 0 && (
          <span className='absolute -top-1 left-3 min-w-4 rounded-full bg-red-notification px-1 text-center text-[10px] leading-4 font-bold'>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Content
          aria-describedby={undefined}
          className='fixed top-16 right-0 bottom-0 flex w-full flex-col border-l border-gray-800 bg-gray-950 focus:outline-none sm:w-[400px] md:top-20'
        >
          <div className='flex items-center justify-between px-6 pt-6 pb-3.5'>
            <RadixDialog.Title className='flex items-center gap-1.5 text-title1-sb text-gray-200'>
              알림 <span className='text-body1-m text-gray-400'>{firstPage?.totalCount}</span>
            </RadixDialog.Title>
            <RadixDialog.Close className='text-body3-m text-gray-300 hover:text-white'>닫기</RadixDialog.Close>
          </div>
          <p className='px-6 pb-3.5 text-body3-m text-gray-400'>읽은 알림은 하루 뒤에 지워집니다.</p>
          {query.isRefetchError && <ErrorState error={query.error} onRetry={loadAndRead} />}
          {query.isPending ? (
            <Loading />
          ) : notifications.length > 0 ? (
            <InfiniteScroll query={query} className='min-h-0 flex-1'>
              <ul>
                {notifications.map(notification => (
                  <NotificationItem key={notification.id} notification={notification} />
                ))}
              </ul>
            </InfiniteScroll>
          ) : query.isLoadingError ? (
            <ErrorState error={query.error} onRetry={loadAndRead} />
          ) : (
            !query.isError && <Empty>알림이 없습니다.</Empty>
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** 보기만 한다. 눌러도 다른 화면으로 가지 않는다. */
function NotificationItem({notification: {title, content, updatedAt}}: {notification: NotificationDto}) {
  return (
    <li className='flex flex-col gap-2 border-t border-gray-900 px-6 py-[18px]'>
      <div className='flex items-center justify-between gap-3'>
        <p className='text-body2-sb text-gray-100'>{title}</p>
        <time dateTime={updatedAt} className='shrink-0 text-caption1-m text-gray-400'>
          {formatTimeAgo(updatedAt)}
        </time>
      </div>
      <p className='text-body3-m-150 wrap-anywhere text-gray-400'>{content}</p>
    </li>
  );
}
