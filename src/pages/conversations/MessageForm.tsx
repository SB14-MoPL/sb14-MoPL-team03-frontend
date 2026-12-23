import type {FormEvent} from 'react';
import Button from '@/components/ui/Button';

const MAX_LENGTH = 500;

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

export default function MessageForm({text, onChange, onSend, isSending, notice, autoFocus}: MessageFormProps) {
  const content = text.trim();
  const canSend = !!content && !isSending && !notice;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (canSend) onSend(content);
  };

  return (
    <form onSubmit={handleSubmit} className='flex flex-col gap-2 px-5 py-5 md:px-[30px]'>
      <div className='flex items-center gap-2'>
        <input
          aria-label='메시지 입력'
          placeholder='메시지 입력...'
          autoComplete='off'
          autoFocus={autoFocus}
          maxLength={MAX_LENGTH}
          value={text}
          readOnly={isSending}
          onChange={event => onChange(event.target.value)}
          className='h-[54px] min-w-0 flex-1 rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        />
        <Button type='submit' disabled={!canSend} className='h-[54px] px-5'>
          전송
        </Button>
      </div>
      <div className='flex min-h-3.5 justify-between gap-3 px-1 text-body3-m text-gray-400'>
        <p role='status'>{notice}</p>
        {text.length >= MAX_LENGTH * 0.8 && (
          <span className='tabular-nums'>
            {text.length}/{MAX_LENGTH}
          </span>
        )}
      </div>
    </form>
  );
}
