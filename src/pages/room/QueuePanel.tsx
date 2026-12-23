import {useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useAddQueueItem, useRemoveQueueItem} from '@/apis/rooms';
import type {RoomState} from '@/apis/types';
import AddVideoForm from '@/components/AddVideoForm';
import {formatDuration} from '@/components/formatDuration';
import Button from '@/components/ui/Button';
import {Empty} from '@/components/ui/StateMessage';
import type {Membership} from '@/stores/roomStore';
import LoadPlaylistDialog from './LoadPlaylistDialog';
import type {SendCommand} from './usePlaybackControl';

interface QueuePanelProps {
  state: RoomState;
  membership: Membership;
  isHost: boolean;
  isSending: boolean;
  onSend: SendCommand;
}

/** 방의 영상 목록. 방장만 추가하고 고르고 뺀다. */
export default function QueuePanel({state, membership, isHost, isSending, onSend}: QueuePanelProps) {
  const {queue, playback} = state;
  const addItem = useAddQueueItem(membership);
  const removeItem = useRemoveQueueItem(membership);
  const [isLoadOpen, setIsLoadOpen] = useState(false);

  const handleAdd = (url: string, onAdded: () => void) =>
    addItem.mutate(url, {
      onSuccess: () => {
        toast(queue.length === 0 ? '영상을 불러왔습니다. 재생을 누르면 시작합니다.' : '재생 목록 끝에 추가했습니다.');
        onAdded();
      },
    });

  return (
    <section aria-label='재생 목록' className='rounded-2xl border border-gray-900 bg-gray-800/40 px-5 py-5 md:px-6'>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-title1-b text-gray-50'>
          재생 목록 <span className='text-body3-b text-gray-400'>{queue.length}</span>
        </h2>
        {isHost && (
          <Button variant='secondary' onClick={() => setIsLoadOpen(true)}>
            플레이리스트 불러오기
          </Button>
        )}
      </div>
      {isHost && (
        <AddVideoForm isPending={addItem.isPending} error={addItem.error} onReset={addItem.reset} onAdd={handleAdd} />
      )}
      {queue.length === 0 ? (
        <Empty>추가한 영상이 없습니다.</Empty>
      ) : (
        <ul className='mt-2 max-h-[340px] overflow-y-auto'>
          {queue.map(({id, video}) => (
            <li key={id} className='flex items-center gap-3.5 border-b border-gray-800 py-3.5 last:border-b-0'>
              <img
                src={video.thumbnailUrl}
                alt=''
                loading='lazy'
                className='aspect-video w-24 shrink-0 rounded-lg border border-gray-800 object-cover'
              />
              <div className='min-w-0 flex-1'>
                <p className='truncate text-body2-sb leading-snug text-gray-50'>{video.title}</p>
                <p className='text-body3-m-150 text-gray-400'>
                  {video.channel} ∙ {formatDuration(video.durationSeconds)}
                </p>
              </div>
              {id === playback.itemId ? (
                <span className='shrink-0 text-body3-b text-pink-400'>선택됨</span>
              ) : (
                isHost && (
                  <span className='flex shrink-0 gap-2 max-sm:flex-col'>
                    <Button
                      variant='secondary'
                      aria-label={`${video.title} 선택`}
                      disabled={isSending}
                      onClick={() => onSend({action: 'SELECT', itemId: id})}
                    >
                      선택
                    </Button>
                    <Button
                      variant='secondary'
                      aria-label={`${video.title} 빼기`}
                      disabled={removeItem.isPending}
                      onClick={() => removeItem.mutate(id, {onError: error => toast.error(getErrorMessage(error))})}
                    >
                      빼기
                    </Button>
                  </span>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      {isLoadOpen && (
        <LoadPlaylistDialog
          room={state.room}
          hasQueue={queue.length > 0}
          membership={membership}
          onClose={() => setIsLoadOpen(false)}
        />
      )}
    </section>
  );
}
