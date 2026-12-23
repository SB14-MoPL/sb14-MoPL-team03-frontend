import {useRef} from 'react';
import {Link} from 'react-router';
import {type PlaylistsFilter, useGroupPlaylists} from '@/apis/playlists';
import type {PlaylistGroupDto} from '@/apis/types';
import ContentTags from '@/components/ContentTags';
import PlaylistCard from '@/components/PlaylistCard';
import InfiniteScroll from '@/components/ui/InfiniteScroll';

interface PlaylistGroupProps {
  group: PlaylistGroupDto;
  filter: PlaylistsFilter;
  /** 묶음 목록을 받은 시각 */
  updatedAt: number;
}

const ARROW = 'grid size-[34px] place-items-center rounded-full bg-gray-800 text-title1-b hover:bg-gray-700';

/** 작품 하나에 연결된 플레이리스트. 한 줄로 놓고 옆으로 스크롤하면 이어서 불러온다. */
export default function PlaylistGroup({group, filter, updatedAt}: PlaylistGroupProps) {
  const {content, matchedCount} = group;
  const query = useGroupPlaylists(group, filter, updatedAt);
  const rowRef = useRef<HTMLDivElement>(null);
  const playlists = query.data.pages.flatMap(page => page.data);
  const scroll = (direction: 1 | -1) =>
    rowRef.current?.scrollBy({left: direction * rowRef.current.clientWidth, behavior: 'smooth'});

  return (
    <section aria-label={content.title} className='mb-7'>
      <div className='mb-2.5 flex min-h-[34px] items-center gap-2.5'>
        <h2 className='min-w-0 truncate text-title1-b leading-snug text-gray-50'>
          <Link to={`/contents/${content.id}`}>{content.title}</Link>
        </h2>
        <ContentTags type={content.type} tags={[]} />
        <span className='text-body3-b text-gray-400'>{matchedCount}</span>
        {matchedCount > 3 && (
          <span className='ml-auto flex gap-1.5 max-md:hidden'>
            <button type='button' aria-label='이전 목록' onClick={() => scroll(-1)} className={ARROW}>
              ‹
            </button>
            <button type='button' aria-label='다음 목록' onClick={() => scroll(1)} className={ARROW}>
              ›
            </button>
          </span>
        )}
      </div>
      <InfiniteScroll query={query} isHorizontal boxRef={rowRef} className='-mx-1 gap-6 px-1 pt-1.5 pb-4'>
        <ul className='contents'>
          {playlists.map(playlist => (
            <li key={playlist.id} className='w-[300px] shrink-0 md:w-[46%] xl:w-[31%]'>
              <PlaylistCard playlist={playlist} contentTitle={content.title} />
            </li>
          ))}
        </ul>
      </InfiniteScroll>
    </section>
  );
}
