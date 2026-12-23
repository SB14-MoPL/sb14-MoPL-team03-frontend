import {CONTENT_TYPE_LABELS} from '@/components/contentType';
import ContentTypeFilter from '@/components/ContentTypeFilter';
import Button from '@/components/ui/Button';
import type {PublicChatProps} from './PublicChatDialog';
import PublicChatPanel from './PublicChatPanel';

/** 시청룸에서 여는 공개 채팅. 방에 있는 동안은 다른 방에 들어갈 수 없어 활성 시청룸을 넣지 않는다. */
export default function PublicChatDock({type, onTypeChange, onClose}: PublicChatProps) {
  return (
    <section
      aria-label='공개 채팅'
      className='flex shrink-0 flex-col gap-3 border-gray-800 bg-gray-950 p-5 max-xl:h-[45%] max-xl:border-t xl:w-[300px] xl:border-r'
    >
      <div className='flex items-center justify-between'>
        <h2 className='text-title1-b text-gray-50'>공개 채팅</h2>
        <Button variant='secondary' onClick={onClose}>
          닫기
        </Button>
      </div>
      <ContentTypeFilter hasAll={false} value={type} onChange={next => next && onTypeChange(next)} />
      <PublicChatPanel key={type} type={type} formLabel={`${CONTENT_TYPE_LABELS[type]} 채팅에 보내기`} />
    </section>
  );
}
