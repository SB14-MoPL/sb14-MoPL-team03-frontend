import * as RadixDialog from '@radix-ui/react-dialog';
import clsx from 'clsx';
import {type ReactNode, useRef} from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  isWide?: boolean;
  children: ReactNode;
}

/** 화면 가운데 뜨는 팝업. 여는 쪽에서 조건부로 렌더링한다. */
export default function Dialog({title, onClose, isWide = false, children}: DialogProps) {
  /** 창을 열 때 초점이 있던 요소. Trigger 없이 열면 Radix가 초점을 돌려주지 않는다. */
  const openerRef = useRef<Element>(null);

  return (
    <RadixDialog.Root open onOpenChange={isOpen => !isOpen && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className='fixed inset-0 bg-black/70' />
        <RadixDialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            openerRef.current = document.activeElement;
          }}
          onCloseAutoFocus={event => {
            if (!(openerRef.current instanceof HTMLElement)) return;
            event.preventDefault();
            openerRef.current.focus();
          }}
          className={clsx(
            'fixed top-1/2 left-1/2 flex max-h-[90dvh] w-[calc(100%-40px)] -translate-1/2 flex-col gap-5 overflow-y-auto rounded-2xl border border-gray-800 bg-gray-900 p-5 focus:outline-none md:p-7',
            isWide ? 'max-w-[640px]' : 'max-w-[480px]',
          )}
        >
          <RadixDialog.Title className='text-title1-sb leading-snug text-gray-100'>{title}</RadixDialog.Title>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
