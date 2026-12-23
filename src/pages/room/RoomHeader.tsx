import {useState} from 'react';
import {useContent} from '@/apis/contents';
import type {RoomState} from '@/apis/types';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';
import Button from '@/components/ui/Button';
import {ErrorState, Loading} from '@/components/ui/StateMessage';

interface RoomHeaderProps {
  state: RoomState;
  isHost: boolean;
  isLeaving: boolean;
  onLeave: () => void;
}

/** 방 제목과 작품, 인원. 작품 정보는 화면을 옮기지 않고 펼쳐 본다. */
export default function RoomHeader({state: {room, members}, isHost, isLeaving, onLeave}: RoomHeaderProps) {
  const {data: content, isPending, error, refetch} = useContent(room.contentId);
  const [isInfoOpen, setIsInfoOpen] = useState(false);

  return (
    <>
      <div className='flex items-start justify-between gap-4'>
        <div className='flex min-w-0 flex-col gap-2'>
          <h1 className='text-header1-sb leading-snug wrap-anywhere text-gray-50'>{room.displayTitle}</h1>
          <p className='text-body3-m-150 text-gray-400'>
            {content && `${CONTENT_TYPE_LABELS[content.type]} ∙ `}
            {room.contentTitle} ∙ {members.length}명 참여 중{' '}
            <button
              type='button'
              aria-expanded={isInfoOpen}
              onClick={() => setIsInfoOpen(!isInfoOpen)}
              className='text-gray-200 underline underline-offset-3'
            >
              작품 정보 {isInfoOpen ? '접기' : '보기'}
            </button>
          </p>
        </div>
        <Button variant={isHost ? 'primary' : 'secondary'} disabled={isLeaving} onClick={onLeave}>
          {isHost ? '방 종료' : '나가기'}
        </Button>
      </div>
      {isInfoOpen && (
        <section aria-label='작품 정보' className='rounded-2xl border border-gray-900 bg-gray-800/40 p-4'>
          {content ? (
            <div className='flex gap-4'>
              <img src={content.thumbnailUrl} alt='' className='h-[90px] w-[60px] shrink-0 rounded-lg object-cover' />
              <div className='flex min-w-0 flex-col gap-2.5'>
                <p className='text-body2-m-140 whitespace-pre-wrap text-gray-200'>{content.description}</p>
                <p className='text-body3-m-150 text-gray-400'>
                  {[`평점 ${content.averageRating.toFixed(1)}`, content.tags.join(', ')].filter(Boolean).join(' ∙ ')}
                </p>
              </div>
            </div>
          ) : isPending ? (
            <Loading />
          ) : (
            <ErrorState error={error} onRetry={() => void refetch()} />
          )}
        </section>
      )}
    </>
  );
}
