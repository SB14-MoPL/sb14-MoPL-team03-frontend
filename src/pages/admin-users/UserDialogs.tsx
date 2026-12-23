import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import type {UserDto} from '@/apis/types';
import {useUpdateUserLocked, useUpdateUserRole} from '@/apis/users';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

interface UserDialogProps {
  user: UserDto;
  onClose: () => void;
}

const showError = (error: unknown) => toast.error(getErrorMessage(error));

export function LockDialog({user, onClose}: UserDialogProps) {
  const {mutate, isPending} = useUpdateUserLocked();
  const locked = !user.locked;

  const handleConfirm = () =>
    mutate(
      {userId: user.id, locked},
      {
        onSuccess: () => {
          toast.success(locked ? '계정을 잠갔습니다.' : '계정 잠금을 해제했습니다.');
          onClose();
        },
        onError: showError,
      },
    );

  return (
    <ConfirmDialog
      title={locked ? '계정 잠금' : '계정 잠금 해제'}
      description={
        locked
          ? `${user.name}님의 계정을 잠그시겠습니까? 로그인이 바로 풀리고, 방장이면 시청룸도 끝납니다.`
          : `${user.name}님의 계정 잠금을 해제하시겠습니까?`
      }
      confirmLabel={locked ? '잠금' : '해제'}
      isPending={isPending}
      onConfirm={handleConfirm}
      onClose={onClose}
    />
  );
}

export function RoleDialog({user, onClose}: UserDialogProps) {
  const {mutate, isPending} = useUpdateUserRole();
  const role = user.role === 'ADMIN' ? 'USER' : 'ADMIN';
  const toRole = role === 'ADMIN' ? 'ADMIN으로' : 'USER로';

  const handleConfirm = () =>
    mutate(
      {userId: user.id, role},
      {
        onSuccess: () => {
          toast.success(`사용자 권한을 ${toRole} 변경했습니다.`);
          onClose();
        },
        onError: showError,
      },
    );

  return (
    <ConfirmDialog
      title='권한 변경'
      description={`${user.name}님의 권한을 ${toRole} 변경하시겠습니까? 이 사용자는 바로 로그아웃되고, 방장이면 시청룸도 끝납니다.`}
      confirmLabel='변경'
      isPending={isPending}
      onConfirm={handleConfirm}
      onClose={onClose}
    />
  );
}
