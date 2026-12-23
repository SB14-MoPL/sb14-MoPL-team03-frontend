import {type FormEvent, useState} from 'react';
import {useCreateRoom} from '@/apis/rooms';
import type {ContentDto, ContentType} from '@/apis/types';
import ContentPicker from '@/components/ContentPicker';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';
import EnterErrorDialog from '@/components/EnterErrorDialog';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import TextField from '@/components/ui/TextField';
import {useRealtimeStore} from '@/stores/realtimeStore';

/** 작품을 넘기면 그 작품으로, 유형을 넘기면 그 유형에서 작품을 골라 만든다. */
type CreateRoomDialogProps = {onClose: () => void} & (
  {content: ContentDto; type?: undefined} | {content?: undefined; type: ContentType}
);

export default function CreateRoomDialog({content: fixedContent, type, onClose}: CreateRoomDialogProps) {
  const isConnected = useRealtimeStore(state => state.connectionId !== null);
  const {mutate: createRoom, isPending, error, reset} = useCreateRoom();
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<ContentDto>();
  const [isPickMissing, setIsPickMissing] = useState(false);
  const content = fixedContent ?? picked;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (content) createRoom({contentId: content.id, title: title.trim() || undefined});
    else setIsPickMissing(true);
  };

  return (
    <Dialog title='시청룸 만들기' onClose={onClose}>
      {type ? (
        // 검색칸에서 엔터를 눌러도 방이 만들어지지 않게 폼 밖에 둔다.
        <div>
          <ContentPicker type={type} selected={picked} onSelect={setPicked} />
          {isPickMissing && !picked && (
            <p role='alert' className='mt-2 px-1 text-body3-m-150 text-pink-400'>
              작품을 골라 주세요.
            </p>
          )}
        </div>
      ) : (
        <div className='flex items-center gap-3'>
          <img src={fixedContent.thumbnailUrl} alt='' className='h-[90px] w-[60px] shrink-0 rounded-lg object-cover' />
          <div className='flex min-w-0 flex-col gap-2'>
            <p className='text-body3-m text-gray-400'>{CONTENT_TYPE_LABELS[fixedContent.type]}</p>
            <p className='text-body1-b leading-snug text-gray-50'>{fixedContent.title}</p>
          </div>
        </div>
      )}
      <form onSubmit={handleSubmit} className='flex flex-col gap-5'>
        <TextField
          label='방 제목 (선택)'
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={100}
          showCount
          placeholder={content ? `${content.title} 같이 보기` : '비우면 작품 제목으로 표시합니다'}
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
