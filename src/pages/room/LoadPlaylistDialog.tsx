import clsx from 'clsx';
import {useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useContentPlaylists} from '@/apis/playlists';
import {useLoadQueue} from '@/apis/rooms';
import type {Room} from '@/apis/types';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SearchInput from '@/components/ui/SearchInput';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import type {Membership} from '@/stores/roomStore';

interface LoadPlaylistDialogProps {
  room: Room;
  hasQueue: boolean;
  membership: Membership;
  onClose: () => void;
}

/** 같은 작품의 플레이리스트를 골라 방의 영상 목록으로 불러온다. */
export default function LoadPlaylistDialog({room, hasQueue, membership, onClose}: LoadPlaylistDialogProps) {
  const [keyword, setKeyword] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const query = useContentPlaylists(room.contentId, {
    view: 'ROOM',
    keywordLike: keyword || undefined,
    sortDirection: 'DESCENDING',
  });
  const {mutate: loadQueue, isPending} = useLoadQueue(membership);
  const playlists = query.data?.pages.flatMap(page => page.data) ?? [];
  const selected = playlists.find(({id}) => id === selectedId);

  const handleLoad = () =>
    selected && loadQueue(selected.id, {onSuccess: onClose, onError: error => toast.error(getErrorMessage(error))});

  return (
    <Dialog title='플레이리스트 불러오기' onClose={onClose}>
      <p className='text-body2-m-140 text-gray-300'>{room.contentTitle}에 연결된 목록입니다.</p>
      <SearchInput label='제목이나 작성자 검색' onSearch={setKeyword} />
      {query.isPending ? (
        <Loading />
      ) : !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : playlists.length === 0 ? (
        <Empty>
          {keyword
            ? '검색 결과가 없습니다.'
            : '이 작품에 연결된 플레이리스트가 없습니다. 유튜브 링크로 영상을 추가할 수 있습니다.'}
        </Empty>
      ) : (
        <InfiniteScroll query={query} className='-m-1 max-h-[300px] p-1'>
          <ul className='flex flex-col gap-2'>
            {playlists.map(({id, title, owner, videoCount}) => (
              <li key={id}>
                <button
                  type='button'
                  aria-pressed={id === selectedId}
                  onClick={() => setSelectedId(id)}
                  className={clsx(
                    'flex w-full flex-col gap-2 rounded-xl border px-4 py-3.5 text-left',
                    id === selectedId ? 'border-pink-600 bg-gray-800' : 'border-gray-800 hover:bg-gray-800/50',
                  )}
                >
                  <span className='text-body2-sb leading-snug text-gray-50'>{title}</span>
                  <span className='text-body3-m text-gray-400'>
                    {owner.name} ∙ 영상 {videoCount}개
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </InfiniteScroll>
      )}
      {hasQueue && <p className='text-body2-m-140 text-gray-300'>지금 재생 목록이 새 목록으로 바뀝니다.</p>}
      <div className='flex justify-end gap-2'>
        <Button variant='secondary' onClick={onClose}>
          취소
        </Button>
        <Button disabled={!selected || isPending} onClick={handleLoad}>
          불러오기
        </Button>
      </div>
    </Dialog>
  );
}
