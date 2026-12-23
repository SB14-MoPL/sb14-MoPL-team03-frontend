import {type FormEvent, useState} from 'react';
import {useNavigate} from 'react-router';
import {toast} from 'sonner';
import {getErrorDetails, getErrorMessage} from '@/apis/client';
import {useChangePassword} from '@/apis/users';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import {useAuthStore} from '@/stores/authStore';

interface InputErrors {
  password?: string;
  passwordConfirm?: string;
}

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const userId = useAuthStore(state => state.user!.id);
  const temporaryPasswordUsed = useAuthStore(state => state.temporaryPasswordUsed);
  const closeTemporaryPassword = useAuthStore(state => state.closeTemporaryPassword);
  const {mutate: changePassword, isPending, error, reset} = useChangePassword();
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [inputErrors, setInputErrors] = useState<InputErrors>({});

  const leave = () => {
    closeTemporaryPassword();
    navigate('/contents', {replace: true});
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    reset(); // 이전 서버 오류가 입력 오류와 함께 남지 않게 지운다
    const nextErrors: InputErrors = {};
    if (password.length < 8) nextErrors.password = '비밀번호는 최소 8자 이상이어야 합니다';
    if (password !== passwordConfirm) nextErrors.passwordConfirm = '비밀번호가 일치하지 않습니다';
    setInputErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    changePassword(
      {userId, password},
      {
        onSuccess: () => {
          toast.success('비밀번호를 변경했습니다.');
          leave();
        },
      },
    );
  };

  const errors: InputErrors = {...inputErrors, ...getErrorDetails(error)};

  return (
    <>
      <h1 className='text-center text-header1-sb text-gray-100'>새 비밀번호를 정해 주세요</h1>
      <form onSubmit={handleSubmit} noValidate className='flex flex-col gap-5'>
        {temporaryPasswordUsed && (
          <p className='text-center text-body2-m-140 text-gray-300'>
            임시 비밀번호로 로그인했습니다. 이제 임시 비밀번호가 이 계정의 비밀번호입니다. 나중에 하기를 눌러도 그대로
            쓸 수 있습니다.
          </p>
        )}
        <TextField
          label='새 비밀번호'
          type='password'
          autoComplete='new-password'
          maxLength={64}
          placeholder='8자 이상 입력해주세요'
          value={password}
          error={errors.password}
          onChange={event => {
            setPassword(event.target.value);
            setInputErrors({}); // 확인 칸의 불일치 문구도 함께 지운다
          }}
        />
        <TextField
          label='새 비밀번호 확인'
          type='password'
          autoComplete='new-password'
          maxLength={64}
          placeholder='한 번 더 입력해주세요'
          value={passwordConfirm}
          error={errors.passwordConfirm}
          onChange={event => {
            setPasswordConfirm(event.target.value);
            setInputErrors({...inputErrors, passwordConfirm: undefined});
          }}
        />
        {error && (
          <p role='alert' className='px-1 text-body3-m-150 text-pink-400'>
            {getErrorMessage(error)}
          </p>
        )}
        <Button type='submit' size='lg' disabled={isPending} className='mt-2.5'>
          비밀번호 변경
        </Button>
        <button
          type='button'
          onClick={leave}
          disabled={isPending}
          className='text-center text-body2-m text-gray-400 hover:text-gray-300 disabled:opacity-60'
        >
          나중에 하기
        </button>
      </form>
    </>
  );
}
