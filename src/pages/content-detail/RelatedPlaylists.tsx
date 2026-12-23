import {useState} from 'react';
import {useContentPlaylistCount, useContentPlaylists} from '@/apis/playlists';
import type {ContentDto} from '@/apis/types';
import PlaylistCard from '@/components/PlaylistCard';
import Button from '@/components/ui/Button';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import SortSelect from '@/components/ui/SortSelect';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import CreatePlaylistDialog from './CreatePlaylistDialog';

type SortBy = 'relevance' | 'updatedAt';
const SORTS: {value: SortBy; label: string}[] = [
  {value: 'relevance', label: '관련도순'},
  {value: 'updatedAt', label: '최신순'},
];

/** 작품에 연결된 플레이리스트를 찾아보고 새로 만든다. */
export default function RelatedPlaylists({content}: {content: ContentDto}) {
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('relevance');
  const [isCreating, setIsCreating] = useState(false);
  const query = useContentPlaylists(content.id, {
    view: 'DETAIL',
    keywordLike: keyword || undefined,
    sortBy,
    sortDirection: 'DESCENDING',
  });
  const playlists = query.data?.pages.flatMap(page => page.data) ?? [];
  const {data: totalCount} = useContentPlaylistCount(content.id);
  // 연결된 플레이리스트가 하나도 없으면 찾을 것도 없으므로 검색과 정렬을 감춘다.
  const hasNone = !keyword && query.data?.pages[0]?.totalCount === 0;

  return (
    <>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-title1-b text-gray-50'>
          관련 플레이리스트 <span className='text-body3-b text-gray-400'>{totalCount}</span>
        </h2>
        <Button onClick={() => setIsCreating(true)}>플레이리스트 만들기</Button>
      </div>
      {!hasNone && (
        <div className='mt-4 flex items-center gap-2'>
          <SearchInput label='제목이나 작성자 검색' onSearch={setKeyword} />
          <SortSelect value={sortBy} options={SORTS} onChange={setSortBy} />
        </div>
      )}

      {query.isPending ? (
        <Loading />
      ) : playlists.length > 0 ? (
        <InfiniteScroll query={query} className='-mx-3 mt-2.5 max-h-[376px] px-3'>
          <ul>
            {playlists.map(playlist => (
              <li key={playlist.id} className='border-t border-white/10 first:border-t-0'>
                <PlaylistCard playlist={playlist} isCompact />
              </li>
            ))}
          </ul>
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>{hasNone ? '연결된 플레이리스트가 없습니다. 첫 목록을 만들어 보세요.' : '검색 결과가 없습니다.'}</Empty>
      )}

      {isCreating && <CreatePlaylistDialog content={content} onClose={() => setIsCreating(false)} />}
    </>
  );
}
