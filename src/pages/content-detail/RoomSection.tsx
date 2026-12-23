import {useState} from 'react';
import {useEnterRoom, useRooms} from '@/apis/rooms';
import type {ContentDto} from '@/apis/types';
import CreateRoomDialog from '@/components/CreateRoomDialog';
import EnterErrorDialog from '@/components/EnterErrorDialog';
import ProfilePopup from '@/components/ProfilePopup';
import Button from '@/components/ui/Button';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useRealtimeStore} from '@/stores/realtimeStore';

/** 작품 상세의 활성 시청룸 */
export default function RoomSection({content}: {content: ContentDto}) {
  const query = useRooms({contentId: content.id});
  const isConnected = useRealtimeStore(state => state.connectionId !== null);
  const {mutate: enterRoom, isPending, error, reset} = useEnterRoom();
  const [isCreating, setIsCreating] = useState(false);
  const rooms = query.data?.pages.flatMap(page => page.data) ?? [];

  return (
    <>
      <div className='flex items-center justify-between gap-2'>
        <h2 className='text-title1-b text-gray-50'>
          활성 시청룸 <span className='text-body3-b text-gray-400'>{query.data?.pages[0]?.totalCount}</span>
        </h2>
        <Button onClick={() => setIsCreating(true)}>시청룸 만들기</Button>
      </div>
      {query.isPending ? (
        <Loading />
      ) : !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rooms.length === 0 ? (
        <Empty>열려 있는 시청룸이 없습니다. 첫 방을 만들어 보세요.</Empty>
      ) : (
        <InfiniteScroll query={query} className='mt-2 max-h-[260px]'>
          <ul>
            {rooms.map(room => (
              <li key={room.id} className='flex items-center gap-4 border-b border-gray-800 py-4 last:border-b-0'>
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-body1-b leading-snug text-gray-50'>{room.displayTitle}</p>
                  <p className='text-body3-m-150 text-gray-400'>
                    방장 <ProfilePopup user={room.host}>{room.host.name}</ProfilePopup> ∙ {room.participantCount}명 참여
                    중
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
      {isCreating && <CreateRoomDialog content={content} onClose={() => setIsCreating(false)} />}
      {error && <EnterErrorDialog error={error} onClose={reset} />}
    </>
  );
}
