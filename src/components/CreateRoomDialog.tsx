import {type FormEvent, useState} from 'react';
import {useCreateRoom} from '@/apis/rooms';
import type {ContentDto} from '@/apis/types';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';
import EnterErrorDialog from '@/components/EnterErrorDialog';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import TextField from '@/components/ui/TextField';
import {useRealtimeStore} from '@/stores/realtimeStore';

export default function CreateRoomDialog({content, onClose}: {content: ContentDto; onClose: () => void}) {
  const isConnected = useRealtimeStore(state => state.connectionId !== null);
  const {mutate: createRoom, isPending, error, reset} = useCreateRoom();
  const [title, setTitle] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    createRoom({contentId: content.id, title: title.trim() || undefined});
  };

  return (
    <Dialog title='시청룸 만들기' onClose={onClose}>
      <form onSubmit={handleSubmit} className='flex flex-col gap-5'>
        <div className='flex items-center gap-3'>
          <img src={content.thumbnailUrl} alt='' className='h-[90px] w-[60px] shrink-0 rounded-lg object-cover' />
          <div className='flex min-w-0 flex-col gap-2'>
            <p className='text-body3-m text-gray-400'>{CONTENT_TYPE_LABELS[content.type]}</p>
            <p className='text-body1-b leading-snug text-gray-50'>{content.title}</p>
          </div>
        </div>
        <TextField
          label='방 제목 (선택)'
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={100}
          showCount
          placeholder={`${content.title} 같이 보기`}
        />
        <p className='text-body3-m-150 text-gray-400'>만들면 바로 입장하고, 내 팔로워에게 알림이 갑니다.</p>
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={onClose}>
            취소
          </Button>
          <Button type='submit' disabled={isPending || !isConnected}>
            만들기
          </Button>
        </div>
      </form>
      {error && <EnterErrorDialog error={error} onClose={reset} />}
    </Dialog>
  );
}
