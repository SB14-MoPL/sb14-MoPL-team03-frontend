import clsx from 'clsx';
import {useParams, useSearchParams} from 'react-router';
import ConversationList from './ConversationList';
import ConversationView from './ConversationView';
import NewConversation from './NewConversation';

/** /conversations?userId={회원 ID}로 들어오면 그 회원과의 대화를 연다. 대화가 없으면 첫 메시지를 쓴다. */
export default function ConversationsPage() {
  const {conversationId} = useParams();
  const userId = useSearchParams()[0].get('userId');
  const isOpen = !!conversationId || !!userId;

  // 좁은 화면에서는 목록과 대화 중 하나만 보여준다. key로 대화마다 새로 그려 쓰다 만 글을 지운다.
  return (
    <div className='flex h-full'>
      <h1 className='sr-only'>메시지</h1>
      <section
        aria-label='대화 목록'
        className={clsx(
          'flex min-w-0 flex-col max-md:flex-1 md:w-[300px] md:shrink-0 md:border-r md:border-gray-800 xl:w-[400px]',
          isOpen && 'max-md:hidden',
        )}
      >
        <ConversationList />
      </section>
      <section
        aria-label='대화'
        className={clsx('flex min-w-0 flex-1 flex-col max-md:pb-20', !isOpen && 'max-md:hidden')}
      >
        {conversationId ? (
          <ConversationView key={conversationId} conversationId={conversationId} />
        ) : userId ? (
          <NewConversation key={userId} userId={userId} />
        ) : (
          <p className='m-auto px-5 text-body2-m text-gray-500'>메시지를 볼 대화를 골라 주세요.</p>
        )}
      </section>
    </div>
  );
}
