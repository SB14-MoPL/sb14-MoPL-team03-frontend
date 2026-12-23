import type {FormEvent, ReactNode} from 'react';
import Button from '@/components/ui/Button';

const MAX_LENGTH = 500;

interface ChatInputProps {
  label: string;
  placeholder?: string;
  text: string;
  onChange: (text: string) => void;
  /** 앞뒤 공백을 뺀 글을 넘긴다. */
  onSend: (content: string) => void;
  /** 보낸 결과를 기다리는 동안 글을 고치지 못하게 한다. */
  isSending?: boolean;
  /** 지금은 보낼 수 없는지 */
  isDisabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  /** 입력칸 아래의 안내 */
  children?: ReactNode;
}

/** 채팅과 메시지가 함께 쓰는 입력칸. 전송 버튼이나 엔터로 보낸다. */
export default function ChatInput(props: ChatInputProps) {
  const {label, placeholder = label, text, onChange, onSend, isSending, isDisabled, autoFocus, className} = props;
  const content = text.trim();
  const canSend = !!content && !isSending && !isDisabled;
  // 글자 수는 한도에 가까워졌을 때만 보여준다.
  const showsCount = text.length >= MAX_LENGTH * 0.8;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) onSend(content);
  };

  return (
    <form onSubmit={handleSubmit} className={className}>
      <div className='flex items-center gap-2'>
        <input
          aria-label={label}
          placeholder={placeholder}
          autoComplete='off'
          autoFocus={autoFocus}
          maxLength={MAX_LENGTH}
          value={text}
          readOnly={isSending}
          onChange={event => onChange(event.target.value)}
          className='h-[54px] min-w-0 flex-1 rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        />
        <Button type='submit' disabled={!canSend} className='h-[54px] rounded-xl px-[18px]'>
          전송
        </Button>
      </div>
      {(props.children || showsCount) && (
        <div className='mt-2 flex justify-between gap-3 px-1 text-body3-m text-gray-400'>
          {props.children}
          {showsCount && (
            <span className='ml-auto tabular-nums'>
              {text.length}/{MAX_LENGTH}
            </span>
          )}
        </div>
      )}
    </form>
  );
}
