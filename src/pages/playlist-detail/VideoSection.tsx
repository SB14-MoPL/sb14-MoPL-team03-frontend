import {type FormEvent, useEffect, useRef, useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useAddPlaylistItem, usePlaylistItems, useRemovePlaylistItem} from '@/apis/playlists';
import type {PlaylistDto, PlaylistItemDto} from '@/apis/types';
import {formatDuration} from '@/components/formatDuration';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Dialog from '@/components/ui/Dialog';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import VideoPreview from './VideoPreview';

interface VideoSectionProps {
  playlist: PlaylistDto;
  /** 상세를 받은 시각 */
  updatedAt: number;
  canEdit: boolean;
}

/** 영상 목록과 작은 플레이어. 작성자와 관리자는 영상을 추가하고 뺄 수 있다. */
export default function VideoSection({playlist, updatedAt, canEdit}: VideoSectionProps) {
  const query = usePlaylistItems(playlist, updatedAt);
  const removeItem = useRemovePlaylistItem(playlist.id);
  const [playing, setPlaying] = useState<PlaylistItemDto>();
  const [removing, setRemoving] = useState<PlaylistItemDto>();
  const [isLastNoticeOpen, setIsLastNoticeOpen] = useState(false);
  const [addedId, setAddedId] = useState<string>();
  const listRef = useRef<HTMLDivElement>(null);
  const items = query.data.pages.flatMap(page => page.data);
  // 상세와 영상 목록은 따로 다시 불러오므로, 보이는 목록과 맞는 영상 목록의 개수를 쓴다.
  const videoCount = query.data.pages.at(-1)!.totalCount;
  const isAddedLoaded = items.some(item => item.id === addedId);

  // 추가한 영상은 맨 뒤에 있으므로 목록 끝으로 옮긴다.
  useEffect(() => {
    if (isAddedLoaded && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [addedId, isAddedLoaded]);

  /** 추가한 영상이 나올 때까지 이어서 불러온다. */
  const showAdded = async ({id}: PlaylistItemDto) => {
    setAddedId(id);
    let result;
    do result = await query.fetchNextPage({cancelRefetch: false});
    while (result.hasNextPage && !result.isError);
  };

  const handleRemove = (item: PlaylistItemDto) =>
    removeItem.mutate(item.id, {
      onSuccess: () => {
        toast('영상을 뺐습니다.');
        setPlaying(current => (current?.id === item.id ? undefined : current));
      },
      onError: error => toast.error(getErrorMessage(error)),
      onSettled: () => setRemoving(undefined),
    });

  return (
    <section>
      <h2 className='text-title1-b'>
        영상 목록 <span className='text-gray-500'>{videoCount}</span>
      </h2>
      {canEdit && <AddVideoForm playlistId={playlist.id} onAdded={item => void showAdded(item)} />}
      <InfiniteScroll query={query} boxRef={listRef} className='-mx-3 mt-2.5 max-h-[440px] px-3'>
        <ul>
          {items.map(item => (
            <li key={item.id} className='flex items-center gap-3.5 border-t border-white/10 py-3.5 first:border-t-0'>
              <button
                type='button'
                aria-label={`${item.video.title} 미리보기`}
                onClick={() => setPlaying(item)}
                className='group flex min-w-0 flex-1 items-center gap-3.5 rounded-xl text-left'
              >
                <img
                  src={item.video.thumbnailUrl}
                  alt=''
                  loading='lazy'
                  className='aspect-video w-28 shrink-0 rounded-xl border border-gray-800 object-cover group-hover:border-gray-500 md:w-[168px]'
                />
                <span className='flex min-w-0 flex-col'>
                  <span className='text-body1-b leading-snug text-gray-50 group-hover:underline'>
                    {item.video.title}
                  </span>
                  <span className='text-body3-m-150 text-gray-400'>
                    {item.video.channel} ∙ {formatDuration(item.video.durationSeconds)}
                    {playing?.id === item.id && <b className='text-pink-400'> ∙ 미리보기 중</b>}
                  </span>
                </span>
              </button>
              {canEdit && (
                <Button
                  variant='secondary'
                  aria-label={`${item.video.title} 빼기`}
                  onClick={() => (videoCount === 1 ? setIsLastNoticeOpen(true) : setRemoving(item))}
                >
                  빼기
                </Button>
              )}
            </li>
          ))}
        </ul>
      </InfiniteScroll>

      {playing && <VideoPreview key={playing.id} video={playing.video} onClose={() => setPlaying(undefined)} />}
      {isLastNoticeOpen && (
        <Dialog title='마지막 영상은 뺄 수 없습니다' onClose={() => setIsLastNoticeOpen(false)}>
          <p className='text-body2-m-140 text-gray-300'>
            플레이리스트에는 영상이 한 개 이상 있어야 합니다. 목록 전체를 지우려면 삭제를 눌러 주세요.
          </p>
          <Button variant='secondary' className='self-end' onClick={() => setIsLastNoticeOpen(false)}>
            닫기
          </Button>
        </Dialog>
      )}
      {removing && (
        <ConfirmDialog
          title='영상을 뺄까요?'
          description={`"${removing.video.title}" 영상을 이 플레이리스트에서 뺍니다.`}
          confirmLabel='빼기'
          isPending={removeItem.isPending}
          onConfirm={() => handleRemove(removing)}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </section>
  );
}

function AddVideoForm({playlistId, onAdded}: {playlistId: string; onAdded: (item: PlaylistItemDto) => void}) {
  const {mutate: addItem, isPending, error, reset} = useAddPlaylistItem(playlistId);
  const [link, setLink] = useState('');
  const [inputError, setInputError] = useState('');
  const message = inputError || (error && getErrorMessage(error));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!link.trim()) return setInputError('유튜브 링크를 입력해 주세요.');
    addItem(link.trim(), {
      onSuccess: item => {
        toast('영상을 추가했습니다.');
        setLink('');
        onAdded(item);
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className='mt-[18px]'>
      <div className='flex items-center gap-2'>
        <input
          aria-label='추가할 유튜브 링크'
          aria-invalid={!!message}
          aria-describedby={message ? 'add-video-error' : undefined}
          placeholder='유튜브 링크를 붙여 넣으세요'
          value={link}
          onChange={event => {
            setLink(event.target.value);
            setInputError('');
            reset();
          }}
          readOnly={isPending}
          maxLength={500}
          className='h-[54px] min-w-0 flex-1 rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        />
        <Button type='submit' disabled={isPending} className='h-[54px] rounded-xl px-[18px]'>
          영상 추가
        </Button>
      </div>
      {message && (
        <p id='add-video-error' role='alert' className='mt-2 text-body3-m-150 text-pink-400'>
          {message}
        </p>
      )}
    </form>
  );
}
