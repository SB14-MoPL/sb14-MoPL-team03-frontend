import * as RadixDialog from '@radix-ui/react-dialog';
import type {ContentType} from '@/apis/types';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';
import ContentTypeFilter from '@/components/ContentTypeFilter';
import Button from '@/components/ui/Button';
import PublicChatPanel from './PublicChatPanel';
import PublicChatRooms from './PublicChatRooms';

export interface PublicChatProps {
  type: ContentType;
  onTypeChange: (type: ContentType) => void;
  onClose: () => void;
}

/** 시청룸 밖에서 여는 공개 채팅. 오른쪽에 그 유형의 활성 시청룸이 있다. */
export default function PublicChatDialog({type, onTypeChange, onClose}: PublicChatProps) {
  return (
    <RadixDialog.Root open onOpenChange={isOpen => !isOpen && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className='fixed inset-0 bg-black/70' />
        <RadixDialog.Content
          aria-describedby={undefined}
          className='fixed top-1/2 left-1/2 flex h-[760px] max-h-[90dvh] w-[calc(100%-40px)] max-w-[1120px] -translate-1/2 flex-col overflow-hidden rounded-[20px] border border-gray-800 bg-gray-950 focus:outline-none'
        >
          <div className='flex shrink-0 items-center justify-between gap-2 border-b border-gray-800 px-5 py-5 md:px-[30px]'>
            <div className='flex flex-wrap items-center gap-x-5 gap-y-2'>
              <RadixDialog.Title className='text-title1-b text-gray-50'>공개 채팅</RadixDialog.Title>
              <ContentTypeFilter hasAll={false} value={type} onChange={next => next && onTypeChange(next)} />
            </div>
            <Button variant='secondary' onClick={onClose}>
              닫기
            </Button>
          </div>
          <div className='flex min-h-0 flex-1 max-md:flex-col'>
            <PublicChatPanel
              key={`chat-${type}`}
              type={type}
              formLabel={`${CONTENT_TYPE_LABELS[type]} 채팅에 메시지를 보내보세요`}
              className='px-5 pt-2.5 pb-5 md:px-[30px] md:pb-[26px]'
            />
            <PublicChatRooms key={`rooms-${type}`} type={type} />
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
