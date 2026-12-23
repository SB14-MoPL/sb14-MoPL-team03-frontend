import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useDeleteContent} from '@/apis/contents';
import type {ContentDto} from '@/apis/types';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export default function DeleteContentDialog({content, onClose}: {content: ContentDto; onClose: () => void}) {
  const {mutate: deleteContent, isPending} = useDeleteContent();

  const handleConfirm = () =>
    deleteContent(content.id, {
      onSuccess: () => {
        toast.success('콘텐츠가 삭제되었습니다.');
        onClose();
      },
      onError: error => toast.error(getErrorMessage(error)),
    });

  return (
    <ConfirmDialog
      title='콘텐츠 삭제'
      confirmLabel='삭제'
      isPending={isPending}
      onConfirm={handleConfirm}
      onClose={onClose}
    >
      &quot;{content.title}&quot; 작품을 삭제할까요? 연결된 플레이리스트와 리뷰가 함께 삭제되고, 열린 시청룸이
      종료됩니다.
    </ConfirmDialog>
  );
}
