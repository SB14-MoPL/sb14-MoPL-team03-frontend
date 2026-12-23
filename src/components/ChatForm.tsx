import {useState} from 'react';
import {toast} from 'sonner';
import ChatInput from './ChatInput';

interface ChatFormProps {
  label: string;
  /** 앞뒤 공백을 뺀 글을 보낸다. 보내지 못했으면 false를 돌려준다. */
  onSend: (content: string) => boolean;
}

/** 시청룸 채팅과 공개 채팅의 입력칸. 돌아오기를 기다리지 않고 보내는 대로 비워 이어서 쓸 수 있게 한다. */
export default function ChatForm({label, onSend}: ChatFormProps) {
  const [text, setText] = useState('');

  const handleSend = (content: string) => {
    if (onSend(content)) setText('');
    else toast.error('연결이 끊겨 보내지 못했습니다. 잠시 후 다시 시도해 주세요.');
  };

  return <ChatInput label={label} text={text} onChange={setText} onSend={handleSend} />;
}
