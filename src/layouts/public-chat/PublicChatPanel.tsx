import clsx from 'clsx';
import {memo, useState} from 'react';
import {usePublicChatHistory, useReloadPublicChatHistory} from '@/apis/publicChats';
import type {ChatMessage, ContentType} from '@/apis/types';
import Avatar from '@/components/Avatar';
import ChatForm from '@/components/ChatForm';
import ProfilePopup from '@/components/ProfilePopup';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useSubscription} from '@/realtime/hooks';
import {publish} from '@/realtime/realtimeClient';
import {formatChatTime, mergeMessages} from './messages';

interface PublicChatPanelProps {
  type: ContentType;
  formLabel: string;
  className?: string;
}

/** 한 유형의 대화와 입력칸. 유형이 바뀌면 key로 새로 만들어 쓰다 만 글까지 지운다. */
export default function PublicChatPanel({type, formLabel, className}: PublicChatPanelProps) {
  const {data: history, isPending, error, refetch} = usePublicChatHistory(type);
  const reloadHistory = useReloadPublicChatHistory(type);
  const [received, setReceived] = useState<ChatMessage[]>([]);
  const messages = mergeMessages(history ?? [], received);

  useSubscription<ChatMessage>(
    `/sub/public-chats/${type}`,
    message => setReceived(current => [...current, message]),
    () => void reloadHistory(),
  );

  return (
    <div className={clsx('flex min-h-0 min-w-0 flex-1 flex-col', className)}>
      {/* 아래에서 위로 쌓아 새 메시지가 오면 맨 아래를 보여주고, 위로 올려 보는 중이면 그 자리를 지킨다. */}
      <div
        tabIndex={0}
        role='log'
        aria-label='공개 채팅 내용'
        className='flex min-h-0 flex-1 flex-col-reverse overflow-y-auto'
      >
        {isPending ? (
          <Loading />
        ) : !history ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : messages.length === 0 ? (
          <Empty>아직 대화가 없습니다. 첫 메시지를 보내 보세요.</Empty>
        ) : (
          <ul className='flex flex-col gap-3.5 py-4'>
            {messages.map(message => (
              <MessageItem key={message.id} message={message} />
            ))}
          </ul>
        )}
      </div>
      <ChatForm label={formLabel} onSend={content => publish(`/pub/public-chats/${type}`, {content})} />
    </div>
  );
}

// 1,000개까지 쌓이므로 새 메시지가 올 때 나머지를 다시 그리지 않는다.
const MessageItem = memo(function MessageItem({message: {sender, content, createdAt}}: {message: ChatMessage}) {
  return (
    <li className='flex gap-2.5'>
      <ProfilePopup user={sender} className='shrink-0 self-start rounded-full'>
        <Avatar imageUrl={sender.profileImageUrl} className='size-7' />
      </ProfilePopup>
      <div className='min-w-0 flex-1'>
        <p className='text-body3-sb text-gray-400'>
          <ProfilePopup user={sender}>{sender.name}</ProfilePopup>{' '}
          <time dateTime={createdAt} className='text-caption1-m text-gray-600'>
            {formatChatTime(createdAt)}
          </time>
        </p>
        <p className='mt-1 text-body2-m-140 wrap-anywhere text-gray-100'>{content}</p>
      </div>
    </li>
  );
});
