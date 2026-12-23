import type {ReactNode} from 'react';
import Button from './Button';
import Dialog from './Dialog';

interface ConfirmDialogProps {
  title: string;
  confirmLabel: string;
  /** 처리하는 동안에는 버튼을 막고 창을 닫지 않는다. */
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
  description?: string;
  children?: ReactNode;
}

/** 되돌리기 어려운 일을 하기 전에 한 번 더 묻는 창 */
export default function ConfirmDialog({
  title,
  confirmLabel,
  isPending,
  onConfirm,
  onClose,
  description,
  children,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} onClose={() => !isPending && onClose()}>
      <p className='text-body2-m-140 text-gray-300'>{description ?? children}</p>
      <div className='flex justify-end gap-2'>
        <Button variant='secondary' onClick={onClose} disabled={isPending}>
          취소
        </Button>
        <Button onClick={onConfirm} disabled={isPending}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
