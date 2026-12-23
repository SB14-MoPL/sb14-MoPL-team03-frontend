import {isAxiosError} from 'axios';
import {useEffect, useEffectEvent, useRef, useState} from 'react';
import {useNavigate, useParams} from 'react-router';
import {useEnterRoom} from '@/apis/rooms';
import EnterErrorDialog from '@/components/EnterErrorDialog';
import Button from '@/components/ui/Button';
import {useAuthStore} from '@/stores/authStore';
import {useRealtimeStore} from '@/stores/realtimeStore';
import {setHostedRoom, setMembership, useMembership, useRoomStore} from '@/stores/roomStore';
import Room from './Room';

export default function RoomPage() {
  const {roomId = ''} = useParams();
  return <RoomEntrance key={roomId} roomId={roomId} />;
}

function RoomEntrance({roomId}: {roomId: string}) {
  const membership = useMembership();
  const [isLeaving, setIsLeaving] = useState(false);

  // 참여를 지우면 다른 화면으로 옮겨 가기 전에 입장 안내가 잠깐 보이므로 그동안 비워 둔다.
  if (isLeaving) return null;
  if (membership?.roomId !== roomId) return <RoomLobby roomId={roomId} />;

  const leaveTo = (move: () => void) => {
    setIsLeaving(true);
    setMembership(null);
    setHostedRoom(null); // 나왔거나 끝난 방이다. 뒤로 가도 자동으로 돌아가지 않는다.
    move();
  };
  return <Room key={membership.membershipId} membership={membership} onLeave={leaveTo} />;
}

/**
 * 새로고침하거나 연결이 끊겨 방에서 나온 상태.
 * 참여자는 직접 다시 입장한다. 방장은 서버가 30초 동안 기다리므로 다시 연결되는 대로 돌아간다.
 */
function RoomLobby({roomId}: {roomId: string}) {
  const navigate = useNavigate();
  const userId = useAuthStore(state => state.user?.id);
  const isHost = useRoomStore(({hostedRoom}) => hostedRoom?.roomId === roomId && hostedRoom.userId === userId);
  const connectionId = useRealtimeStore(state => state.connectionId);
  const {mutate: enterRoom, isPending, error, reset} = useEnterRoom();
  /** 자동으로 돌아가기를 시도한 연결. 연결마다 한 번만 시도한다. */
  const triedRef = useRef<string>(null);
  /** 입장하지 못한 연결. 다시 연결되면 또 시도한다. */
  const [failedConnectionId, setFailedConnectionId] = useState<string | null>(null);
  const [isEnded, setIsEnded] = useState(false);
  const isReturning = isHost && (!connectionId || connectionId !== failedConnectionId);

  const enter = () =>
    enterRoom(roomId, {
      onError: enterError => {
        setFailedConnectionId(connectionId);
        const status = isAxiosError(enterError) ? enterError.response?.status : undefined;
        if (status === 410) setIsEnded(true);
        if (status === 404 || status === 410) setHostedRoom(null); // 끝난 방이다.
      },
    });
  const returnToRoom = useEffectEvent(enter);

  useEffect(() => {
    if (!isHost || !connectionId || triedRef.current === connectionId) return;
    triedRef.current = connectionId;
    returnToRoom();
  }, [isHost, connectionId]);

  let title = '시청룸에 들어가 있지 않습니다';
  let description = '새로고침하거나 연결이 끊기면 시청룸에서 퇴장됩니다. 이어서 보려면 다시 입장해 주세요.';
  if (isEnded) {
    title = '종료된 시청룸입니다';
    description = '이 방은 끝나서 다시 입장할 수 없습니다. 작품 목록에서 다른 방을 골라 주세요.';
  } else if (isReturning) {
    title = '시청룸으로 돌아가는 중입니다';
    description = '연결이 끊긴 뒤 30초 안에 돌아오면 멈춘 위치부터 이어서 진행합니다. 30초가 지나면 방이 종료됩니다.';
  }

  return (
    <div className='flex min-h-full flex-col items-center justify-center gap-5 px-5 py-20 text-center'>
      <h1 className='text-header1-sb leading-snug text-gray-50'>{title}</h1>
      <p className='text-body2-m-140 text-gray-400'>{description}</p>
      <div className='flex gap-2'>
        <Button variant='secondary' onClick={() => navigate('/contents')}>
          작품 목록으로
        </Button>
        {!isEnded && (
          <Button disabled={isPending || !connectionId} onClick={enter}>
            입장
          </Button>
        )}
      </div>
      {error && <EnterErrorDialog error={error} onClose={reset} />}
    </div>
  );
}
