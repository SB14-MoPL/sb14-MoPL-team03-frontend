import {type ChangeEvent, type FormEvent, useEffect, useRef, useState} from 'react';
import {toast} from 'sonner';
import {getErrorDetails, getErrorMessage} from '@/apis/client';
import {useUpdateProfile} from '@/apis/profiles';
import type {UserProfileDto} from '@/apis/types';
import Avatar from '@/components/Avatar';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import TextField from '@/components/ui/TextField';

export default function ProfileEditDialog({profile, onClose}: {profile: UserProfileDto; onClose: () => void}) {
  const {mutate: updateProfile, isPending, error, reset} = useUpdateProfile();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.name);
  const [picked, setPicked] = useState<{file: File; previewUrl: string}>();
  const [inputError, setInputError] = useState('');

  const previewUrl = picked?.previewUrl;
  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) setPicked({file, previewUrl: URL.createObjectURL(file)});
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextName = name.trim();
    if (nextName.length < 2) {
      reset(); // 앞서 저장하다 받은 서버 오류를 지운다
      return setInputError('이름은 최소 2자 이상이어야 합니다');
    }
    setInputError('');
    const isRenamed = nextName !== profile.name;
    if (!isRenamed && !picked) return onClose();
    updateProfile(
      {userId: profile.id, name: isRenamed ? nextName : undefined, image: picked?.file},
      {
        onSuccess: () => {
          toast.success('프로필이 업데이트되었습니다');
          onClose();
        },
      },
    );
  };

  // 저장 중에 닫으면 결과를 알 수 없으므로 끝날 때까지 열어 둔다.
  const handleClose = () => {
    if (!isPending) onClose();
  };

  return (
    <Dialog title='프로필 수정' onClose={handleClose}>
      <form onSubmit={handleSubmit} noValidate className='flex flex-col gap-5'>
        <div className='flex items-center gap-3'>
          <Avatar imageUrl={previewUrl ?? profile.profileImageUrl} className='size-[110px]' />
          <input
            ref={fileInputRef}
            type='file'
            accept='image/*'
            aria-label='프로필 사진'
            onChange={handlePick}
            className='hidden'
          />
          <Button variant='secondary' onClick={() => fileInputRef.current?.click()}>
            사진 바꾸기
          </Button>
        </div>
        <TextField
          label='이름'
          autoComplete='name'
          maxLength={20}
          showCount
          placeholder='이름 입력'
          value={name}
          onChange={event => {
            setName(event.target.value);
            setInputError('');
          }}
          error={inputError || getErrorDetails(error).name}
        />
        {error && (
          <p role='alert' className='px-1 text-body3-m-150 text-pink-400'>
            {getErrorMessage(error)}
          </p>
        )}
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={handleClose} disabled={isPending}>
            취소
          </Button>
          <Button type='submit' disabled={isPending}>
            저장
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
