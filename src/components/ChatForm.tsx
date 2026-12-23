import {type FormEvent, useState} from 'react';
import {toast} from 'sonner';
import Button from '@/components/ui/Button';

const MAX_LENGTH = 500;

interface ChatFormProps {
  label: string;
  /** 앞뒤 공백을 뺀 글을 보낸다. 보내지 못했으면 false를 돌려준다. */
  onSend: (content: string) => boolean;
}

/** 시청룸 채팅과 공개 채팅이 함께 쓰는 입력칸. 전송 버튼이나 엔터로 보낸다. */
export default function ChatForm({label, onSend}: ChatFormProps) {
  const [text, setText] = useState('');
  const content = text.trim();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!content) return;
    if (onSend(content)) setText('');
    else toast.error('연결이 끊겨 보내지 못했습니다. 잠시 후 다시 시도해 주세요.');
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className='flex items-center gap-2'>
        <input
          aria-label={label}
          placeholder={label}
          autoComplete='off'
          maxLength={MAX_LENGTH}
          value={text}
          onChange={event => setText(event.target.value)}
          className='h-[54px] min-w-0 flex-1 rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        />
        <Button type='submit' disabled={!content} className='h-[54px] rounded-xl px-[18px]'>
          전송
        </Button>
      </div>
      {/* 글자 수는 한도에 가까워졌을 때만 보여준다. */}
      {text.length >= MAX_LENGTH * 0.8 && (
        <p className='mt-2 text-right text-body3-m text-gray-400 tabular-nums'>
          {text.length}/{MAX_LENGTH}
        </p>
      )}
    </form>
  );
}
