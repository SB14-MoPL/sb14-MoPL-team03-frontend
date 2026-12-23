import {useState} from 'react';
import {type PlaylistsFilter, usePlaylistGroups} from '@/apis/playlists';
import type {ContentType} from '@/apis/types';
import ContentTypeFilter from '@/components/ContentTypeFilter';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import SortSelect from '@/components/ui/SortSelect';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import PlaylistGroup from './PlaylistGroup';

const SORTS: {value: PlaylistsFilter['sortBy']; label: string}[] = [
  {value: 'updatedAt', label: '최신순'},
  {value: 'likes', label: '좋아요순'},
];

export default function PlaylistsPage() {
  const [type, setType] = useState<ContentType>();
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<PlaylistsFilter['sortBy']>('updatedAt');
  const filter: PlaylistsFilter = {
    typeEqual: type,
    keywordLike: keyword || undefined,
    sortBy,
    sortDirection: 'DESCENDING',
  };
  const query = usePlaylistGroups(filter);
  const groups = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <div className='flex h-full flex-col gap-6 px-5 pt-6 md:px-10 md:pt-10 xl:px-[70px]'>
      <h1 className='text-header1-b'>플레이리스트</h1>
      <div className='flex flex-wrap items-center justify-between gap-4'>
        <ContentTypeFilter value={type} onChange={setType} />
        <div className='flex items-center gap-2.5 max-md:w-full'>
          <SearchInput label='제목, 콘텐츠, 작성자 검색' onSearch={setKeyword} />
          <SortSelect value={sortBy} options={SORTS} onChange={setSortBy} />
        </div>
      </div>

      {query.isPending ? (
        <Loading />
      ) : groups.length > 0 ? (
        <InfiniteScroll query={query} className='-mx-3.5 min-h-0 flex-1 px-3.5 pt-2 pb-24 md:pb-6'>
          {groups.map(group => (
            <PlaylistGroup key={group.content.id} group={group} filter={filter} updatedAt={query.dataUpdatedAt} />
          ))}
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>플레이리스트가 없습니다.</Empty>
      )}
    </div>
  );
}
