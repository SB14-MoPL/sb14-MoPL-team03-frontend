import {useQueryClient} from '@tanstack/react-query';
import {isAxiosError} from 'axios';
import {useEffect, useEffectEvent, useRef, useState} from 'react';
import {useBlocker, useNavigate} from 'react-router';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {roomStateKey, type RoomSnapshot, useLeaveRoom, useRoomState} from '@/apis/rooms';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {ErrorState, Loading} from '@/components/ui/StateMessage';
import {useSubscription} from '@/realtime/hooks';
import {useAuthStore} from '@/stores/authStore';
import {type Membership, useRoomStore} from '@/stores/roomStore';
import HostAwayNotice from './HostAwayNotice';
import MemberList from './MemberList';
import PlaybackControls from './PlaybackControls';
import QueuePanel from './QueuePanel';
import RoomChat from './RoomChat';
import RoomHeader from './RoomHeader';
import RoomPlayer from './RoomPlayer';
import SyncError from './SyncError';
import {applyRoomEvent, type RoomEvent} from './roomEvents';
import {usePlaybackControl} from './usePlaybackControl';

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
  const {data: state, error, isFetching, refetch} = useRoomState(membership);
  const isHost = useAuthStore(({user}) => user?.id === state?.room.host.userId);
  const {mutate: leaveRoom, isPending: isLeaving} = useLeaveRoom();
  const {send, isSending, failureCount, settle} = usePlaybackControl(membership);
  /** 끝났다고 알린 재생. 재생하거나 옮길 때마다 changedAt이 바뀐다. */
  const endedAtRef = useRef('');
  const [isClosing, setIsClosing] = useState(false);

  const goToContents = () => navigate('/contents');
  /** 나가기 요청의 응답을 기다리는 중인지 */
  const isLeavingRef = useRef(false);
  /** 방이 끝났을 때 보여줄 안내. 끝나지 않았으면 비어 있다. */
  const closedMessageRef = useRef('');

  const leaveClosedRoom = (move: () => void) => {
    toast(closedMessageRef.current);
    onLeave(move);
  };
  const handleClosed = () => {
    // 종료 이유의 값이 명세에 없어, 방장을 기다리던 중이었는지로 구분한다.
    closedMessageRef.current = state?.returnDeadline
      ? '방장이 돌아오지 않아 시청룸이 종료됐습니다.'
      : '시청룸이 종료됐습니다.';
    // 나가는 중이면 내가 끝낸 방일 수 있다. 응답을 받은 뒤에 정한다.
    if (!isLeavingRef.current) leaveClosedRoom(goToContents);
  };

  useSubscription<RoomEvent>(
    `/sub/rooms/${roomId}/events`,
    async event => {
      if (event.type === 'CLOSED') return handleClosed();
      // 이벤트가 잇달아 와도 앞의 것까지 반영한 상태에서 이어 간다.
      const current = queryClient.getQueryData<RoomSnapshot>(queryKey);
      const next = current && applyRoomEvent(current, event);
      if (!next) await queryClient.invalidateQueries({queryKey});
      // 이미 반영한 이벤트면 저장하지 않는다. 다시 저장하면 동기화 실패 안내가 지워진다.
      else if (next !== current) queryClient.setQueryData(queryKey, next);
      if (event.type === 'PLAYBACK') settle(event.commandId);
    },
    () => void queryClient.invalidateQueries({queryKey}),
  );

  // 구독하기 전에 끝난 방은 이벤트가 오지 않고 조회할 때 알 수 있다.
  const isClosed = isAxiosError(error) && error.response?.status === 410;
  const handleGone = useEffectEvent(handleClosed);
  useEffect(() => {
    if (isClosed) handleGone();
  }, [isClosed]);

  // 다른 화면은 방에서 나가야 볼 수 있다. 로그아웃하면 참여가 먼저 지워지므로 묻지 않는다.
  const blocker = useBlocker(
    ({currentLocation, nextLocation}) =>
      useRoomStore.getState().membership === membership && currentLocation.pathname !== nextLocation.pathname,
  );

  const leave = (move: () => void) => {
    isLeavingRef.current = true;
    leaveRoom(
      {membership, isHost},
      {
        onSuccess: () => {
          if (isHost) toast('시청룸을 종료했습니다.');
          onLeave(move);
        },
        onError: leaveError => {
          isLeavingRef.current = false;
          // 요청은 실패했지만 그사이 방이 끝났으면 나간다.
          if (closedMessageRef.current) leaveClosedRoom(move);
          else toast.error(getErrorMessage(leaveError));
        },
      },
    );
  };

  if (!state) return error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <Loading />;

  // 영상이 끝난 것은 방장의 화면이 서버에 알린다. 거절돼도 되풀이하지 않게 한 재생에서 한 번만 보낸다.
  const handleEnded = () => {
    const {state: playbackState, changedAt} = state.playback;
    if (!isHost || playbackState !== 'PLAYING' || endedAtRef.current === changedAt) return;
    if (send({action: 'ENDED'})) endedAtRef.current = changedAt;
  };

  const isMoving = blocker.state === 'blocked';
  const otherCount = state.members.length - 1;
  const closeDescription = [
    isMoving && '다른 화면으로 가면 방이 종료됩니다.',
    otherCount > 0 && `참여자 ${otherCount}명도 함께 퇴장합니다.`,
    '종료한 방은 다시 열 수 없습니다.',
  ];

  return (
    <div className='flex min-h-full flex-col lg:h-full lg:flex-row'>
      <div className='flex min-w-0 flex-1 flex-col gap-3.5 px-5 pt-6 pb-8 *:shrink-0 lg:overflow-y-auto lg:pr-[34px] lg:pb-28 lg:pl-10'>
        <RoomHeader
          state={state}
          isHost={isHost}
          isLeaving={isLeaving}
          onLeave={() => (isHost ? setIsClosing(true) : leave(goToContents))}
        />
        {error && !isClosed && <SyncError isRetrying={isFetching} onRetry={() => void refetch()} />}
        {state.returnDeadline && <HostAwayNotice deadline={state.returnDeadline} clockOffsetMs={state.clockOffsetMs} />}
        <RoomPlayer
          state={state}
          isHost={isHost}
          isSending={isSending}
          failureCount={failureCount}
          onSend={send}
          onEnded={handleEnded}
        />
        <PlaybackControls
          key={state.playback.itemId}
          state={state}
          isHost={isHost}
          isSending={isSending}
          onSend={send}
          onEnded={handleEnded}
        />
        <QueuePanel state={state} membership={membership} isHost={isHost} isSending={isSending} onSend={send} />
      </div>
      <aside className='flex min-h-0 shrink-0 flex-col border-gray-800 max-lg:border-t max-lg:pb-28 lg:w-[340px] lg:border-l'>
        <MemberList state={state} />
        <RoomChat roomId={roomId} members={state.members} />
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
          onConfirm={() => leave(() => (isMoving ? blocker.proceed() : goToContents()))}
          onClose={() => {
            setIsClosing(false);
            blocker.reset?.();
          }}
        />
      )}
    </div>
  );
}
