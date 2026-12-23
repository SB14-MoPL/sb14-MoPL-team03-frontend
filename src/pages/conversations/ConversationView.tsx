import {useEffect, useState} from 'react';
import {useLocation, useNavigate} from 'react-router';
import {toast} from 'sonner';
import {sendMessage, useConversation, useMessages, useReadMessage} from '@/apis/conversations';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import {ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
import {useRealtimeStore} from '@/stores/realtimeStore';
import ConversationHeader from './ConversationHeader';
import MessageForm from './MessageForm';
import MessageItem from './MessageItem';

const SEND_TIMEOUT = 5_000;

/** 첫 메시지를 쓰는 중에 대화가 생겼을 때 넘겨받는, 쓰던 글 */
export interface DraftState {
  draft: string;
}

export default function ConversationView({conversationId}: {conversationId: string}) {
  const myId = useAuthStore(state => state.user?.id);
  const isConnected = useRealtimeStore(state => state.status === 'connected');
  const conversation = useConversation(conversationId);
  const query = useMessages(conversationId);
  const {mutate: readMessage} = useReadMessage(conversationId);
  const navigate = useNavigate();
  const {pathname, state} = useLocation() as {pathname: string; state: DraftState | null};
  const [draft] = useState(state?.draft ?? '');
  const [text, setText] = useState(draft);
  /** 돌아오기를 기다리는 메시지. newestId는 보낼 때 목록에 있던 가장 최신 메시지다. */
  const [sending, setSending] = useState<{content: string; newestId?: string} | null>(null);

  const messages = query.data?.pages.flatMap(page => page.data) ?? []; // 최신 메시지가 앞에 있다
  const receivedId = messages.find(({sender}) => sender.userId !== myId)?.id;
  const readId = conversation.data?.lastReadMessageId;
  const isLoaded = conversation.isSuccess;

  // 방문 기록에 남으면 뒤로 왔을 때 지운 글이 되살아나므로 넘겨받은 뒤 지운다.
  useEffect(() => {
    if (state) void navigate(pathname, {replace: true, state: null});
  }, [state, pathname, navigate]);

  // WebSocket 전송에는 응답도 식별자도 없다. 보낸 뒤에 들어온 내 메시지 중 본문이 같은 것이 있으면 입력칸을 비운다.
  const newestIndex = messages.findIndex(({id}) => id === sending?.newestId);
  const arrived = newestIndex === -1 ? messages : messages.slice(0, newestIndex);
  if (sending && arrived.some(({sender, content}) => sender.userId === myId && content === sending.content)) {
    setSending(null);
    setText('');
  }
  useEffect(() => {
    if (!sending) return;
    const timer = setTimeout(() => {
      setSending(null);
      toast.error('메시지를 보내지 못했습니다. 다시 시도해 주세요.');
    }, SEND_TIMEOUT);
    return () => clearTimeout(timer);
  }, [sending]);

  // 대화를 열어 둔 동안 받은 메시지는 모두 읽은 것으로 본다.
  useEffect(() => {
    if (isLoaded && receivedId && receivedId !== readId) readMessage(receivedId);
  }, [isLoaded, receivedId, readId, readMessage]);

  if (conversation.isPending || query.isPending) return <Loading />;
  if (!conversation.data || !query.data) {
    const retry = () => {
      void conversation.refetch();
      void query.refetch();
    };
    return <ErrorState error={conversation.error ?? query.error} onRetry={retry} />;
  }

  const handleSend = (content: string) => {
    if (sendMessage(conversationId, content)) setSending({content, newestId: messages[0]?.id});
  };

  return (
    <>
      <ConversationHeader partner={conversation.data.with} />
      {/* 아래에서 위로 쌓아 최신 메시지에서 시작하고, 이전 메시지가 위에 붙어도 보던 자리를 지킨다. */}
      <InfiniteScroll query={query} className='flex min-h-0 flex-1 flex-col-reverse px-5 md:px-[30px]'>
        <ul aria-label='대화 내용' className='flex flex-col gap-3.5 py-[30px]'>
          {messages.toReversed().map(message => (
            <MessageItem key={message.id} message={message} isMine={message.sender.userId === myId} />
          ))}
        </ul>
      </InfiniteScroll>
      <MessageForm
        text={text}
        onChange={setText}
        onSend={handleSend}
        isSending={!!sending}
        autoFocus={!!draft}
        notice={isConnected ? undefined : '연결하는 중입니다. 연결되면 보낼 수 있습니다.'}
      />
    </>
  );
}
