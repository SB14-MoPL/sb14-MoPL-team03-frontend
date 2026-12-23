import {useState} from 'react';
import {useEnterRoom, useRooms} from '@/apis/rooms';
import type {ContentType} from '@/apis/types';
import CreateRoomDialog from '@/components/CreateRoomDialog';
import EnterErrorDialog from '@/components/EnterErrorDialog';
import ProfilePopup from '@/components/ProfilePopup';
import Button from '@/components/ui/Button';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useRealtimeStore} from '@/stores/realtimeStore';

/** 고른 유형의 활성 시청룸. 여기서 바로 입장하거나 방을 만든다. */
export default function PublicChatRooms({type}: {type: ContentType}) {
  const query = useRooms({typeEqual: type});
  const isConnected = useRealtimeStore(state => state.connectionId !== null);
  const {mutate: enterRoom, isPending, error, reset} = useEnterRoom();
  const [isCreating, setIsCreating] = useState(false);
  const rooms = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <section
      aria-label='활성 시청룸'
      className='flex min-h-0 shrink-0 flex-col gap-3.5 border-gray-800 p-5 max-md:h-[42%] max-md:border-t md:w-[320px] md:border-l lg:w-[400px] lg:p-6'
    >
      <h3 className='text-body1-b text-gray-50'>
        활성 시청룸 <span className='text-body3-b text-gray-400'>{query.data?.pages[0]?.totalCount}</span>
      </h3>
      {query.isPending ? (
        <div className='flex-1'>
          <Loading />
        </div>
      ) : !query.data ? (
        <div className='min-h-0 flex-1 overflow-y-auto'>
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        </div>
      ) : rooms.length === 0 ? (
        <div className='min-h-0 flex-1 overflow-y-auto'>
          <Empty>열린 방이 없습니다.</Empty>
        </div>
      ) : (
        <InfiniteScroll query={query} className='min-h-0 flex-1'>
          <ul>
            {rooms.map(room => (
              <li key={room.id} className='flex items-center gap-3.5 border-b border-gray-800 py-3.5 last:border-b-0'>
                <img src={room.thumbnailUrl} alt='' className='h-[90px] w-[60px] shrink-0 rounded-lg object-cover' />
                <div className='min-w-0 flex-1'>
                  <p className='line-clamp-2 text-body2-sb leading-snug text-gray-50'>{room.displayTitle}</p>
                  <p className='truncate text-body3-m-150 text-gray-400'>{room.contentTitle}</p>
                  <p className='text-body3-m-150 text-gray-400'>
                    <ProfilePopup user={room.host}>{room.host.name}</ProfilePopup> ∙ {room.participantCount}명
                  </p>
                </div>
                <Button
                  aria-label={`${room.displayTitle} 입장`}
                  disabled={isPending || !isConnected}
                  onClick={() => enterRoom(room.id)}
                >
                  입장
                </Button>
              </li>
            ))}
          </ul>
        </InfiniteScroll>
      )}
      <Button className='h-[54px] shrink-0 rounded-xl' onClick={() => setIsCreating(true)}>
        시청룸 만들기
      </Button>
      {isCreating && <CreateRoomDialog type={type} onClose={() => setIsCreating(false)} />}
      {error && <EnterErrorDialog error={error} onClose={reset} />}
    </section>
  );
}
