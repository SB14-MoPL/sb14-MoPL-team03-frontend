import {type FormEvent, useState} from 'react';
import {getErrorMessage} from '@/apis/client';
import Button from '@/components/ui/Button';

interface AddVideoFormProps {
  isPending: boolean;
  error: unknown;
  /** 추가에 성공하면 onAdded를 불러 칸을 비운다. */
  onAdd: (url: string, onAdded: () => void) => void;
  /** 링크를 고치면 앞의 오류를 지운다. */
  onReset: () => void;
}

/** 유튜브 링크로 영상을 추가하는 칸. 플레이리스트와 시청룸이 함께 쓴다. */
export default function AddVideoForm({isPending, error, onAdd, onReset}: AddVideoFormProps) {
  const [link, setLink] = useState('');
  const [inputError, setInputError] = useState('');
  const message = inputError || (error ? getErrorMessage(error) : '');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!link.trim()) return setInputError('유튜브 링크를 입력해 주세요.');
    onAdd(link.trim(), () => setLink(''));
  };

  return (
    <form onSubmit={handleSubmit} className='mt-[18px]'>
      <div className='flex items-center gap-2'>
        <input
          aria-label='추가할 유튜브 링크'
          aria-invalid={!!message}
          aria-describedby={message ? 'add-video-error' : undefined}
          placeholder='유튜브 링크를 붙여 넣으세요'
          value={link}
          onChange={event => {
            setLink(event.target.value);
            setInputError('');
            onReset();
          }}
          readOnly={isPending}
          maxLength={500}
          className='h-[54px] min-w-0 flex-1 rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        />
        <Button type='submit' disabled={isPending} className='h-[54px] rounded-xl px-[18px]'>
          영상 추가
        </Button>
      </div>
      {message && (
        <p id='add-video-error' role='alert' className='mt-2 text-body3-m-150 text-pink-400'>
          {message}
        </p>
      )}
    </form>
  );
}
