import Button from './Button';
import Dialog from './Dialog';

interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  isPending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** 되돌릴 수 없는 일을 하기 전에 한 번 더 묻는다. 처리하는 동안에는 취소할 수 없다. */
export default function ConfirmDialog(props: ConfirmDialogProps) {
  const {title, description, confirmLabel, isPending, onConfirm, onClose} = props;
  return (
    <Dialog title={title} onClose={() => !isPending && onClose()}>
      <p className='text-body2-m-140 text-gray-300'>{description}</p>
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
