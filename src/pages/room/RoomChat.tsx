import {useState} from 'react';
import type {ChatMessage, RoomMember} from '@/apis/types';
import ChatForm from '@/components/ChatForm';
import ProfilePopup from '@/components/ProfilePopup';
import {useSubscription} from '@/realtime/hooks';
import {publish} from '@/realtime/realtimeClient';
import {useAuthStore} from '@/stores/authStore';

/** 참여자가 들어오고 나간 안내. 서버가 보내지 않으므로 참여자 목록이 바뀐 것을 보고 만든다. */
interface Notice {
  id: string;
  notice: string;
}

function describeChanges(previous: RoomMember[], next: RoomMember[]): Notice[] {
  const without = (from: RoomMember[], others: RoomMember[]) =>
    from.filter(({user}) => !others.some(other => other.user.userId === user.userId));
  const toNotice = (text: string) => ({id: crypto.randomUUID(), notice: text});
  return [
    ...without(previous, next).map(({user}) => toNotice(`${user.name}님이 나갔습니다.`)),
    ...without(next, previous).map(({user}) => toNotice(`${user.name}님이 입장했습니다.`)),
  ];
}

/** 방 채팅. 저장하지 않으므로 입장한 뒤에 받은 메시지만 보인다. */
export default function RoomChat({roomId, members}: {roomId: string; members: RoomMember[]}) {
  const myId = useAuthStore(state => state.user?.id);
  const [lines, setLines] = useState<(ChatMessage | Notice)[]>([]);
  // 처음에는 나만 빼 두어 내가 입장했다는 안내로 시작한다.
  const [seenMembers, setSeenMembers] = useState(() => members.filter(({user}) => user.userId !== myId));
  if (seenMembers !== members) {
    setSeenMembers(members);
    setLines([...lines, ...describeChanges(seenMembers, members)]);
  }

  useSubscription<ChatMessage>(`/sub/rooms/${roomId}/chat`, message => setLines(current => [...current, message]));

  return (
    <section
      aria-label='시청룸 채팅'
      className='flex min-h-0 flex-1 flex-col px-5 py-[22px] max-lg:h-[440px] lg:px-[26px]'
    >
      <h2 className='text-title1-b text-gray-50'>시청룸 채팅</h2>
      {/* 아래에서 위로 쌓아 새 메시지가 오면 맨 아래를 보여주고, 위로 올려 보는 중이면 그 자리를 지킨다. */}
      <div
        tabIndex={0}
        aria-label='채팅 내용'
        role='log'
        className='flex min-h-0 flex-1 flex-col-reverse overflow-y-auto'
      >
        <ul className='flex flex-col gap-3.5 py-4'>
          {lines.map(line =>
            'notice' in line ? (
              <li key={line.id} className='text-center text-caption1-m leading-snug text-gray-500'>
                {line.notice}
              </li>
            ) : (
              <li key={line.id} className='text-body2-m-140 wrap-anywhere text-gray-100'>
                <ProfilePopup user={line.sender} className='mr-1.5 font-bold text-gray-400'>
                  {line.sender.name}
                </ProfilePopup>
                {line.content}
              </li>
            ),
          )}
        </ul>
      </div>
      <ChatForm label='채팅을 입력해주세요' onSend={content => publish(`/pub/rooms/${roomId}/chat`, {content})} />
    </section>
  );
}
