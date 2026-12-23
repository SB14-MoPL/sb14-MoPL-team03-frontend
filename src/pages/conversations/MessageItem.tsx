import clsx from 'clsx';
import type {DirectMessageDto} from '@/apis/types';
import Avatar from '@/components/Avatar';

/** 오늘이면 시각만, 아니면 날짜도 보여준다. */
function formatSentAt(createdAt: string) {
  const date = new Date(createdAt);
  const time = date.toLocaleTimeString('ko-KR', {hour: 'numeric', minute: '2-digit'});
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${time}`;
}

export default function MessageItem({message, isMine}: {message: DirectMessageDto; isMine: boolean}) {
  return (
    <li className={clsx('flex items-end gap-1.5', isMine && 'flex-row-reverse')}>
      {!isMine && <Avatar imageUrl={message.sender.profileImageUrl} className='size-6' />}
      <p
        className={clsx(
          'max-w-[600px] min-w-0 px-3 py-1.5 text-body2-m-140 wrap-anywhere whitespace-pre-wrap',
          isMine ? 'rounded-[20px_2px_20px_20px] bg-pink-700' : 'rounded-[20px_20px_20px_2px] bg-gray-800',
        )}
      >
        <span className='sr-only'>{isMine ? '나' : message.sender.name}: </span>
        {message.content}
      </p>
      <time dateTime={message.createdAt} className='shrink-0 py-1 text-caption1-m text-gray-500'>
        {formatSentAt(message.createdAt)}
      </time>
    </li>
  );
}
