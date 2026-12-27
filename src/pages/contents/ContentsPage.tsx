import {useState} from 'react';
import {useContents} from '@/apis/contents';
import type {ContentDto, ContentType} from '@/apis/types';
import ContentFormDialog from '@/components/ContentFormDialog';
import ContentTypeFilter from '@/components/ContentTypeFilter';
import OptionsMenu from '@/components/OptionsMenu';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import SortSelect from '@/components/ui/SortSelect';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
import ContentCard from './ContentCard';
import DeleteContentDialog from './DeleteContentDialog';

const SORTS: {value: 'createdAt' | 'rate'; label: string}[] = [
  {value: 'createdAt', label: '최신순'},
  {value: 'rate', label: '평점순'},
];

export default function ContentsPage() {
  const isAdmin = useAuthStore(state => state.user?.role === 'ADMIN');
  // 수정하거나 지운 카드는 목록에서 사라질 수 있어 창은 카드가 아니라 여기에 둔다.
  const [dialog, setDialog] = useState<{name: 'edit' | 'delete'; content: ContentDto} | null>(null);
  const [type, setType] = useState<ContentType>();
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'rate'>('createdAt');
  const query = useContents({
    typeEqual: type,
    keywordLike: keyword || undefined,
    sortBy,
    sortDirection: 'DESCENDING',
  });
  const contents = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <div className='flex h-full flex-col gap-6 px-5 pt-6 md:px-10 md:pt-10 xl:px-[70px]'>
      <h1 className='text-header1-b'>콘텐츠 같이 보기</h1>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <ContentTypeFilter value={type} onChange={setType} />
        <div className='flex items-center gap-2.5 max-md:w-full'>
          <SearchInput label='검색어를 입력하세요' onSearch={setKeyword} />
          <SortSelect value={sortBy} options={SORTS} onChange={setSortBy} />
        </div>
      </div>

      {query.isPending ? (
        <Loading />
      ) : contents.length > 0 ? (
        <InfiniteScroll query={query} className='-mx-3.5 min-h-0 flex-1 px-3.5 pt-2 pb-24 md:pb-6'>
          <ul className='grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 xl:gap-x-[30px] xl:gap-y-10'>
            {contents.map(content => (
              <li key={content.id} className='relative min-w-0'>
                <ContentCard content={content} />
                {isAdmin && (
                  <OptionsMenu
                    title={content.title}
                    className='absolute top-3 right-3'
                    onEdit={() => setDialog({name: 'edit', content})}
                    onDelete={() => setDialog({name: 'delete', content})}
                  />
                )}
              </li>
            ))}
          </ul>
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>콘텐츠가 없습니다.</Empty>
      )}

      {dialog?.name === 'edit' && <ContentFormDialog content={dialog.content} onClose={() => setDialog(null)} />}
      {dialog?.name === 'delete' && <DeleteContentDialog content={dialog.content} onClose={() => setDialog(null)} />}
    </div>
  );
}
