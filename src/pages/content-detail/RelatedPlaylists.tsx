import {useEffect, useState} from 'react';
import {useContentPlaylistCount, useContentPlaylists} from '@/apis/playlists';
import type {ContentDto} from '@/apis/types';
import PlaylistCard from '@/components/PlaylistCard';
import Button from '@/components/ui/Button';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import SortSelect from '@/components/ui/SortSelect';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useAuthStore} from '@/stores/authStore';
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
  const [isMineOnly, setIsMineOnly] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const userId = useAuthStore(state => state.user?.id);
  const query = useContentPlaylists(content.id, {
    view: 'DETAIL',
    keywordLike: keyword || undefined,
    sortBy,
    sortDirection: 'DESCENDING',
  });
  const {hasNextPage, isFetching, isFetchNextPageError, fetchNextPage} = query;
  const loaded = query.data?.pages.flatMap(page => page.data) ?? [];
  // 이름은 겹칠 수 있으므로 작성자의 ID로 가린다.
  const playlists = isMineOnly ? loaded.filter(({owner}) => owner.userId === userId) : loaded;
  const {data: totalCount} = useContentPlaylistCount(content.id);
  // 연결된 플레이리스트가 하나도 없으면 찾을 것도 없으므로 검색과 정렬을 감춘다.
  const hasNone = !keyword && query.data?.pages[0]?.totalCount === 0;

  // 작성자로 거르는 API가 없다. 내 목록이 뒤쪽 페이지에 있어도 빠지지 않도록 스크롤하지 않아도 끝까지 불러온다.
  // 이어서 불러오지 못하면 멈추고, 목록 아래의 다시 시도 버튼을 누르면 이어 간다.
  const canLoadRest = isMineOnly && hasNextPage && !isFetching && !isFetchNextPageError;
  useEffect(() => {
    if (canLoadRest) void fetchNextPage({cancelRefetch: false});
  }, [canLoadRest, fetchNextPage]);

  const getEmptyMessage = () => {
    if (hasNone) return '연결된 플레이리스트가 없습니다. 첫 목록을 만들어 보세요.';
    if (keyword) return '검색 결과가 없습니다.';
    return '이 작품에 내가 만든 플레이리스트가 없습니다.';
  };

  return (
    <>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-title1-b text-gray-50'>
          관련 플레이리스트 <span className='text-body3-b text-gray-400'>{totalCount}</span>
        </h2>
        <Button onClick={() => setIsCreating(true)}>플레이리스트 만들기</Button>
      </div>
      {!hasNone && (
        <>
          <div className='mt-4 flex items-center gap-2'>
            <SearchInput label='제목이나 작성자 검색' onSearch={setKeyword} />
            <SortSelect value={sortBy} options={SORTS} onChange={setSortBy} />
          </div>
          <label className='mt-3 flex w-fit cursor-pointer items-center gap-2 py-1 text-body3-m text-gray-300'>
            <input
              type='checkbox'
              checked={isMineOnly}
              onChange={event => setIsMineOnly(event.target.checked)}
              className='size-4 accent-pink-600'
            />
            내가 만든 목록만 보기
          </label>
        </>
      )}

      {query.isPending ? (
        <Loading />
      ) : playlists.length > 0 || (isMineOnly && hasNextPage) ? (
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
        <Empty>{getEmptyMessage()}</Empty>
      )}

      {isCreating && <CreatePlaylistDialog content={content} onClose={() => setIsCreating(false)} />}
    </>
  );
}
