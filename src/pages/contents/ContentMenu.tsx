import {useEffect, useRef, useState} from 'react';
import moreIcon from '@/assets/icons/more.svg';

const ITEM = 'rounded-md px-3 py-2.5 text-left text-body3-m text-gray-100 hover:bg-gray-700';

interface ContentMenuProps {
  title: string;
  onEdit: () => void;
  onDelete: () => void;
}

/** 관리자가 작품 카드에서 여는 수정·삭제 메뉴 */
export default function ContentMenu({title, onEdit, onDelete}: ContentMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // 바깥을 누르거나 Esc를 누르면 닫는다.
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const select = (action: () => void) => () => {
    setIsOpen(false);
    action();
  };

  return (
    <div ref={boxRef} className='absolute top-3 right-3'>
      <button
        type='button'
        aria-label={`${title} 옵션`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className='grid size-8 place-items-center rounded-full border border-gray-300 bg-white/90'
      >
        <img src={moreIcon} alt='' className='size-5' />
      </button>
      {isOpen && (
        <div className='absolute top-full right-0 mt-2 grid min-w-30 rounded-lg border border-gray-700 bg-gray-800 p-1'>
          <button type='button' onClick={select(onEdit)} className={ITEM}>
            수정
          </button>
          <button type='button' onClick={select(onDelete)} className={ITEM}>
            삭제
          </button>
        </div>
      )}
    </div>
  );
}
