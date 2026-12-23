import clsx from 'clsx';
import {useState} from 'react';
import {useContents} from '@/apis/contents';
import type {ContentDto, ContentType} from '@/apis/types';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';

interface ContentPickerProps {
  type: ContentType;
  selected: ContentDto | undefined;
  onSelect: (content: ContentDto) => void;
}

/** 한 유형의 작품을 제목이나 태그로 찾아 하나 고른다. */
export default function ContentPicker({type, selected, onSelect}: ContentPickerProps) {
  const [keyword, setKeyword] = useState('');
  const query = useContents(
    {typeEqual: type, keywordLike: keyword || undefined, sortBy: 'createdAt', sortDirection: 'DESCENDING'},
    6,
  );
  const contents = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <div role='group' aria-label='작품' className='flex flex-col gap-2.5'>
      <SearchInput label='작품 검색' onSearch={setKeyword} />
      <InfiniteScroll query={query} className='h-[260px] rounded-xl border-[1.5px] border-gray-700 p-1.5'>
        {query.isPending ? (
          <Loading />
        ) : !query.data ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : contents.length === 0 ? (
          <Empty>{keyword ? '검색 결과가 없습니다.' : '콘텐츠가 없습니다.'}</Empty>
        ) : (
          <ul>
            {contents.map(content => (
              <li key={content.id}>
                <button
                  type='button'
                  aria-pressed={content.id === selected?.id}
                  onClick={() => onSelect(content)}
                  className={clsx(
                    'flex w-full items-center gap-3 rounded-lg border-[1.5px] px-2.5 py-1.5 text-left',
                    content.id === selected?.id
                      ? 'border-pink-500 bg-pink-500/10'
                      : 'border-transparent hover:bg-white/5',
                  )}
                >
                  <img src={content.thumbnailUrl} alt='' className='h-[60px] w-10 shrink-0 rounded-md object-cover' />
                  <span className='flex min-w-0 flex-1 flex-col gap-1'>
                    <span className='truncate text-body2-sb leading-snug text-gray-50'>{content.title}</span>
                    <span className='truncate text-body3-m-150 text-gray-400'>
                      {[CONTENT_TYPE_LABELS[content.type], content.tags.join(', ')].filter(Boolean).join(' ∙ ')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </InfiniteScroll>
      <p className='px-1 text-body3-m-150 text-gray-300'>
        {selected ? `고른 작품: ${selected.title}` : '작품을 한 개 골라 주세요.'}
      </p>
    </div>
  );
}
