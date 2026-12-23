import clsx from 'clsx';
import {useState} from 'react';
import type {ContentType} from '@/apis/types';
import PublicChatDialog from './PublicChatDialog';
import PublicChatDock from './PublicChatDock';

/** 모든 화면의 왼쪽 아래 버튼으로 여는 공개 채팅. 시청룸에서는 영상을 가리지 않게 화면 옆에 붙인다. */
export default function PublicChat({isInRoom}: {isInRoom: boolean}) {
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState<ContentType>('movie');
  const Chat = isInRoom ? PublicChatDock : PublicChatDialog;

  return (
    <>
      <button
        type='button'
        aria-label={isOpen ? '공개 채팅 닫기' : '공개 채팅 열기'}
        onClick={() => setIsOpen(!isOpen)}
        className={clsx(
          'fixed bottom-5 left-5 z-10 grid size-[62px] place-items-center rounded-full bg-pink-500 shadow-lg shadow-black/60 md:bottom-7 md:left-[30px]',
          // 좁은 화면에서는 아래에 열린 채팅의 입력칸을 가리므로 숨긴다.
          isOpen && 'max-md:hidden',
        )}
      >
        <span className='relative h-[21px] w-7 rounded-lg bg-white after:absolute after:-bottom-1.5 after:left-1.5 after:border-t-8 after:border-r-[9px] after:border-t-white after:border-r-transparent' />
      </button>
      {isOpen && <Chat type={type} onTypeChange={setType} onClose={() => setIsOpen(false)} />}
    </>
  );
}
