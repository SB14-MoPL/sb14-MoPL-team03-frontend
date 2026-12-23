import {type FormEvent, type ReactNode, useId, useState} from 'react';
import {getErrorMessage} from '@/apis/client';
import Button from '@/components/ui/Button';

const MAX_LENGTH = 500;
/** 글자 수는 최대 길이에 가까워졌을 때만 보여준다. */
const COUNT_FROM = MAX_LENGTH * 0.8;

interface CommentFormProps {
  label: string;
  initialText?: string;
  submitLabel: string;
  isPending: boolean;
  error: unknown;
  /** 앞뒤 공백을 뺀 내용을 넘긴다. 저장에 성공하면 clear로 입력을 비울 수 있다. */
  onSubmit: (text: string, clear: () => void) => void;
  autoFocus?: boolean;
  /** 저장 버튼 옆에 둘 버튼 */
  children?: ReactNode;
}

/** 댓글 작성과 수정이 함께 쓰는 한 줄 입력 */
export default function CommentForm(props: CommentFormProps) {
  const {label, initialText = '', submitLabel, isPending, error, onSubmit, autoFocus, children} = props;
  const errorId = useId();
  const [text, setText] = useState(initialText);
  const [inputError, setInputError] = useState('');
  const message = inputError || (error ? getErrorMessage(error) : '');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return setInputError('댓글 내용을 입력해 주세요.');
    onSubmit(text.trim(), () => setText(''));
  };

  return (
    <form onSubmit={handleSubmit} className='flex flex-col gap-2'>
      <div className='flex items-center gap-2'>
        <input
          aria-label={label}
          aria-invalid={!!message}
          aria-describedby={message ? errorId : undefined}
          placeholder='댓글을 입력해주세요'
          autoFocus={autoFocus}
          value={text}
          onChange={event => {
            setText(event.target.value);
            setInputError('');
          }}
          readOnly={isPending}
          maxLength={MAX_LENGTH}
          className='h-[54px] min-w-0 flex-1 rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        />
        <Button type='submit' disabled={isPending} className='h-[54px] rounded-xl px-[18px]'>
          {submitLabel}
        </Button>
        {children}
      </div>
      {text.length >= COUNT_FROM && (
        <span className='self-end text-body3-m text-gray-400 tabular-nums'>
          {text.length}/{MAX_LENGTH}
        </span>
      )}
      {message && (
        <p id={errorId} role='alert' className='text-body3-m-150 text-pink-400'>
          {message}
        </p>
      )}
    </form>
  );
}
