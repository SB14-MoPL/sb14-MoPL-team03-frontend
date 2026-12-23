import {useQueryClient} from '@tanstack/react-query';
import {isAxiosError} from 'axios';
import {useEffect, useEffectEvent, useState} from 'react';
import {useBlocker, useNavigate} from 'react-router';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {roomStateKey, useLeaveRoom, useRoomState} from '@/apis/rooms';
import type {RoomState} from '@/apis/types';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import {useSubscription} from '@/realtime/hooks';
import {useAuthStore} from '@/stores/authStore';
import {type Membership, useRoomStore} from '@/stores/roomStore';
import MemberList from './MemberList';
import RoomHeader from './RoomHeader';
import {applyRoomEvent, type RoomEvent} from './roomEvents';

interface RoomProps {
  membership: Membership;
  /** 참여를 지우고 넘겨받은 이동을 실행한다. */
  onLeave: (move: () => void) => void;
}

/** 입장한 뒤의 시청룸 */
export default function Room({membership, onLeave}: RoomProps) {
  const {roomId} = membership;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const queryKey = roomStateKey(membership);
  const {data: state, error, refetch} = useRoomState(membership);
  const isHost = useAuthStore(({user}) => user?.id === state?.room.host.userId);
  const {mutate: leaveRoom, isPending: isLeaving} = useLeaveRoom();
  const [isClosing, setIsClosing] = useState(false);

  const goToContents = () => onLeave(() => navigate('/contents'));
  const showClosed = () => {
    if (isLeaving) return; // 내가 끝낸 방이다. 응답을 받으면 나간다.
    toast('시청룸이 종료됐습니다.');
    goToContents();
  };

  useSubscription<RoomEvent>(
    `/sub/rooms/${roomId}/events`,
    event => {
      if (event.type === 'CLOSED') return showClosed();
      // 이벤트가 잇달아 와도 앞의 것까지 반영한 상태에서 이어 간다.
      const current = queryClient.getQueryData<RoomState>(queryKey);
      const next = current && applyRoomEvent(current, event);
      if (next) queryClient.setQueryData(queryKey, next);
      else void queryClient.invalidateQueries({queryKey});
    },
    () => void queryClient.invalidateQueries({queryKey}),
  );

  // 구독하기 전에 끝난 방은 이벤트가 오지 않고 조회할 때 알 수 있다.
  const isClosed = isAxiosError(error) && error.response?.status === 410;
  const handleClosed = useEffectEvent(showClosed);
  useEffect(() => {
    if (isClosed) handleClosed();
  }, [isClosed]);

  // 다른 화면은 방에서 나가야 볼 수 있다. 로그아웃하면 참여가 먼저 지워지므로 묻지 않는다.
  const blocker = useBlocker(
    ({currentLocation, nextLocation}) =>
      useRoomStore.getState().membership === membership && currentLocation.pathname !== nextLocation.pathname,
  );

  const leave = (move: () => void) =>
    leaveRoom(
      {membership, isHost},
      {
        onSuccess: () => {
          if (isHost) toast('시청룸을 종료했습니다.');
          onLeave(move);
        },
        onError: leaveError => toast.error(getErrorMessage(leaveError)),
      },
    );

  if (!state) return error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <Loading />;

  const isMoving = blocker.state === 'blocked';
  const otherCount = state.members.length - 1;
  const closeDescription = [
    isMoving && '다른 화면으로 가면 방이 종료됩니다.',
    otherCount > 0 && `참여자 ${otherCount}명도 함께 퇴장합니다.`,
    '종료한 방은 다시 열 수 없습니다.',
  ];

  return (
    <div className='flex min-h-full flex-col lg:h-full lg:flex-row'>
      <div className='flex min-w-0 flex-1 flex-col gap-3.5 px-5 pt-6 pb-8 lg:overflow-y-auto lg:pr-[34px] lg:pb-28 lg:pl-10'>
        <RoomHeader
          state={state}
          isHost={isHost}
          isLeaving={isLeaving}
          onLeave={() => (isHost ? setIsClosing(true) : leave(() => navigate('/contents')))}
        />
        <Empty>영상 재생은 준비 중입니다.</Empty>
      </div>
      <aside className='flex shrink-0 flex-col border-gray-800 max-lg:border-t max-lg:pb-28 lg:w-[340px] lg:border-l'>
        <MemberList state={state} />
      </aside>

      {(isMoving || isClosing) && (
        <ConfirmDialog
          title={isHost ? '시청룸을 종료할까요?' : '시청룸에서 나갈까요?'}
          description={
            isHost
              ? closeDescription.filter(Boolean).join(' ')
              : '다른 화면은 시청룸에서 나가야 볼 수 있습니다. 방이 열려 있는 동안에는 다시 입장할 수 있습니다.'
          }
          confirmLabel={isHost ? '방 종료' : '나가기'}
          isPending={isLeaving}
          onConfirm={() => leave(() => (isMoving ? blocker.proceed() : navigate('/contents')))}
          onClose={() => {
            setIsClosing(false);
            blocker.reset?.();
          }}
        />
      )}
    </div>
  );
}
