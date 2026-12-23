import {isAxiosError} from 'axios';
import {getErrorMessage} from '@/apis/client';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';

function describe(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 409) {
    return {
      title: '이미 시청룸에 참여 중입니다',
      description: '한 계정은 한 창에서만 시청룸에 참여할 수 있습니다. 참여 중인 방에서 나온 뒤 다시 시도해 주세요.',
    };
  }
  if (status === 410) {
    return {title: '종료된 시청룸입니다', description: '방금 방이 끝났습니다. 다른 방을 골라 주세요.'};
  }
  return {title: '시청룸에 들어가지 못했습니다', description: getErrorMessage(error)};
}

/** 시청룸을 만들거나 입장하지 못한 이유를 보여준다. */
export default function EnterErrorDialog({error, onClose}: {error: unknown; onClose: () => void}) {
  const {title, description} = describe(error);
  return (
    <Dialog title={title} onClose={onClose}>
      <p className='text-body2-m-140 text-gray-300'>{description}</p>
      <div className='flex justify-end'>
        <Button variant='secondary' onClick={onClose}>
          닫기
        </Button>
      </div>
    </Dialog>
  );
}
