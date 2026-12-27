import {useEffect, useRef, useState} from 'react';
import moreIcon from '@/assets/icons/more.svg';

const ITEM = 'rounded-md px-3 py-2.5 text-left text-body3-m text-gray-100 hover:bg-gray-700';

interface OptionsMenuProps {
  /** 무엇의 메뉴인지 버튼 이름에 넣는다. */
  title: string;
  /** 메뉴를 둘 위치. relative나 absolute를 넘겨야 목록이 버튼 아래에 뜬다. */
  className: string;
  onEdit: () => void;
  onDelete: () => void;
}

/** 작품 카드와 플레이리스트 상세가 함께 쓰는 수정·삭제 메뉴 */
export default function OptionsMenu({title, className, onEdit, onDelete}: OptionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // 바깥을 누르거나 Tab으로 나가거나 Esc를 누르면 닫는다.
  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: Event) => {
      if (!boxRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const select = (action: () => void) => () => {
    setIsOpen(false);
    // 누른 항목은 사라지므로, 창을 닫으면 초점이 돌아올 메뉴 버튼으로 먼저 옮긴다.
    buttonRef.current?.focus();
    action();
  };

  return (
    <div ref={boxRef} className={className}>
      <button
        ref={buttonRef}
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
