import {useState} from 'react';
import {Navigate, useNavigate} from 'react-router';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useConversationWith, useCreateConversation, useRecipient} from '@/apis/conversations';
import {ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
import ConversationHeader from './ConversationHeader';
import type {DraftState} from './ConversationView';
import MessageForm from './MessageForm';

/** 회원과의 기존 대화를 열거나, 없으면 첫 메시지를 쓴다. 대화는 첫 메시지를 보낼 때 생긴다. */
export default function NewConversation({userId}: {userId: string}) {
  const navigate = useNavigate();
  const isMe = useAuthStore(state => state.user?.id === userId);
  const conversation = useConversationWith(userId);
  const recipient = useRecipient(userId);
  const {mutate: createConversation, isPending: isSending, isSuccess: isSent} = useCreateConversation();
  const [text, setText] = useState('');

  if (isMe) return <Navigate to='/conversations' replace />;
  // 쓰는 중에 상대가 먼저 보내 대화가 생기면 쓰던 글을 가지고 옮긴다. 보내는 중이면 전송이 끝난 뒤에 옮긴다.
  if (conversation.data && !isSending && !isSent) {
    const state: DraftState = {draft: text};
    return <Navigate to={`/conversations/${conversation.data.id}`} state={state} replace />;
  }
  if (conversation.isPending || recipient.isPending) return <Loading />;
  if (conversation.data === undefined || !recipient.data) {
    const retry = () => {
      void conversation.refetch();
      void recipient.refetch();
    };
    return <ErrorState error={conversation.error ?? recipient.error} onRetry={retry} />;
  }

  const handleSend = (content: string) =>
    createConversation(
      {withUserId: userId, content},
      {
        onSuccess: ({id}) => navigate(`/conversations/${id}`, {replace: true}),
        onError: error => toast.error(getErrorMessage(error)),
      },
    );

  return (
    <>
      <ConversationHeader
        partner={{userId, name: recipient.data.name, profileImageUrl: recipient.data.profileImageUrl}}
      />
      <p className='m-auto px-5 text-body2-m text-gray-500'>새로운 대화를 시작합니다.</p>
      <MessageForm text={text} onChange={setText} onSend={handleSend} isSending={isSending} />
    </>
  );
}
