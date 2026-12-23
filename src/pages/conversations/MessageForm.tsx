import ChatInput from '@/components/ChatInput';

interface MessageFormProps {
  text: string;
  onChange: (text: string) => void;
  /** 앞뒤 공백을 뺀 내용을 넘긴다. */
  onSend: (content: string) => void;
  isSending: boolean;
  /** 지금 보낼 수 없는 이유 */
  notice?: string;
  autoFocus?: boolean;
}

/** 메시지 입력칸. 보낸 메시지가 돌아올 때까지 글을 남겨 두므로, 비우는 때는 화면이 정한다. */
export default function MessageForm({notice, ...props}: MessageFormProps) {
  return (
    <ChatInput
      label='메시지 입력'
      placeholder='메시지 입력...'
      isDisabled={!!notice}
      className='px-5 py-5 md:px-[30px]'
      {...props}
    >
      <p role='status' className='min-h-3.5'>
        {notice}
      </p>
    </ChatInput>
  );
}
