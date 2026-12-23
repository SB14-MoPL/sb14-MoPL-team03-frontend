import clsx from 'clsx';
import {useState} from 'react';
import {NavLink} from 'react-router';
import {useConversations} from '@/apis/conversations';
import type {ConversationDto} from '@/apis/types';
import Avatar from '@/components/Avatar';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';

export default function ConversationList() {
  const [keyword, setKeyword] = useState('');
  const query = useConversations(keyword || undefined);
  const conversations = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <>
      <div className='border-b border-gray-800 px-6 py-3.5'>
        <SearchInput label='이름으로 검색하세요' onSearch={setKeyword} />
      </div>
      {query.isPending ? (
        <Loading />
      ) : conversations.length > 0 ? (
        <InfiniteScroll query={query} className='min-h-0 flex-1 max-md:pb-24'>
          <ul>
            {conversations.map(conversation => (
              <ConversationItem key={conversation.id} conversation={conversation} />
            ))}
          </ul>
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>{keyword ? '검색 결과가 없습니다.' : '대화 목록이 없습니다.'}</Empty>
      )}
    </>
  );
}

function ConversationItem({conversation}: {conversation: ConversationDto}) {
  const {id, with: partner, lastestMessage, hasUnread} = conversation;
  return (
    <li>
      <NavLink
        to={`/conversations/${id}`}
        className={({isActive}) =>
          clsx('flex items-center gap-3 px-6 py-5', isActive ? 'bg-white/10' : 'hover:bg-white/5')
        }
      >
        {/* 열어 둔 대화는 받는 대로 읽으므로 안 읽음 표시를 하지 않는다. */}
        {({isActive}) => (
          <>
            <Avatar imageUrl={partner.profileImageUrl} className='size-14' />
            <span className='flex min-w-0 flex-1 flex-col gap-1.5'>
              <span className='truncate text-body2-sb leading-snug text-gray-400'>{partner.name}</span>
              <span
                className={clsx('truncate text-body3-m-150', hasUnread && !isActive ? 'text-white' : 'text-gray-400')}
              >
                {lastestMessage.content}
              </span>
            </span>
            {hasUnread && !isActive && (
              <span role='img' aria-label='안 읽음' className='size-2 shrink-0 rounded-full bg-red-notification' />
            )}
          </>
        )}
      </NavLink>
    </li>
  );
}
