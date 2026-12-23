import clsx from 'clsx';
import {useState} from 'react';
import {useUserPlaylists} from '@/apis/profiles';
import PlaylistCard from '@/components/PlaylistCard';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';

/** 만든 플레이리스트와 구독 중인 플레이리스트를 탭으로 나눠 보여준다. */
export default function ProfilePlaylists({userId}: {userId: string}) {
  const [selected, setSelected] = useState(0);
  // 두 탭에 개수를 보여주려고 함께 불러온다.
  const owned = useUserPlaylists(userId, 'OWNED');
  const subscribed = useUserPlaylists(userId, 'SUBSCRIBED');
  const tabs = [
    {label: '플레이리스트', empty: '플레이리스트가 없습니다.', query: owned},
    {label: '구독 중인 플레이리스트', empty: '구독 중인 플레이리스트가 없습니다.', query: subscribed},
  ];
  const {label, empty, query} = tabs[selected]!;
  const playlists = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <section aria-label={label} className='flex flex-col gap-5'>
      <div role='group' aria-label='플레이리스트 구분' className='flex flex-wrap gap-x-6 border-b border-gray-800'>
        {tabs.map((tab, index) => (
          <button
            key={tab.label}
            type='button'
            aria-pressed={index === selected}
            onClick={() => setSelected(index)}
            className={clsx(
              '-mb-px border-b-2 py-3 text-body1-b transition-colors',
              index === selected
                ? 'border-gray-50 text-gray-50'
                : 'border-transparent text-gray-400 hover:text-gray-300',
            )}
          >
            {tab.label} <span className='text-gray-500'>{tab.query.data?.pages.at(-1)?.totalCount}</span>
          </button>
        ))}
      </div>

      {query.isPending ? (
        <Loading />
      ) : playlists.length > 0 ? (
        // 탭을 바꾸면 스크롤을 맨 위에서 시작한다.
        <InfiniteScroll key={selected} query={query} className='max-h-[450px]'>
          <ul>
            {playlists.map(playlist => (
              <li key={playlist.id} className='border-b border-gray-800 px-2 hover:bg-gray-800/30'>
                <PlaylistCard playlist={playlist} isCompact showsSubscribers />
              </li>
            ))}
          </ul>
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>{empty}</Empty>
      )}
    </section>
  );
}
