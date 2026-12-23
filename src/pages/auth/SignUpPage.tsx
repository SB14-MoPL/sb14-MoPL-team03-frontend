import {type ChangeEvent, type FormEvent, useState} from 'react';
import {Link, useNavigate} from 'react-router';
import {toast} from 'sonner';
import {useSignUp} from '@/apis/auth';
import {getErrorDetails, getErrorMessage} from '@/apis/client';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

const EMPTY_FORM = {email: '', name: '', password: '', passwordConfirm: ''};
type SignUpForm = typeof EMPTY_FORM;

function validate({email, name, password, passwordConfirm}: SignUpForm) {
  const errors: Partial<SignUpForm> = {};
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = '올바른 이메일 형식이 아닙니다';
  if (name.trim().length < 2) errors.name = '이름은 최소 2자 이상이어야 합니다';
  if (password.length < 8) errors.password = '비밀번호는 최소 8자 이상이어야 합니다';
  if (password !== passwordConfirm) errors.passwordConfirm = '비밀번호가 일치하지 않습니다';
  return errors;
}

export default function SignUpPage() {
  const navigate = useNavigate();
  const {mutate: signUp, isPending, error, reset} = useSignUp();
  const [form, setForm] = useState(EMPTY_FORM);
  const [inputErrors, setInputErrors] = useState<Partial<SignUpForm>>({});

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    reset(); // 이전 서버 오류가 입력 오류와 함께 남지 않게 지운다
    const nextErrors = validate(form);
    setInputErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    signUp(
      {email: form.email.trim(), name: form.name.trim(), password: form.password},
      {
        onSuccess: () => {
          toast.success('회원가입이 완료되었습니다');
          navigate('/sign-in');
        },
      },
    );
  };

  const errors: Partial<SignUpForm> = {...inputErrors, ...getErrorDetails(error)};
  const field = (key: keyof SignUpForm) => ({
    value: form[key],
    error: errors[key],
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setForm({...form, [key]: event.target.value});
      // 비밀번호를 고치면 확인 칸의 불일치 문구도 지운다.
      setInputErrors({...inputErrors, [key]: undefined, ...(key === 'password' && {passwordConfirm: undefined})});
    },
  });

  return (
    <>
      <h1 className='text-center text-header1-sb text-gray-100'>모두의 플리에 가입하세요</h1>
      <form onSubmit={handleSubmit} noValidate className='flex flex-col gap-5'>
        <TextField
          label='이메일'
          type='email'
          autoComplete='email'
          maxLength={254}
          placeholder='이메일 입력'
          {...field('email')}
        />
        <TextField
          label='이름'
          autoComplete='name'
          maxLength={20}
          showCount
          placeholder='이름 입력'
          {...field('name')}
        />
        <TextField
          label='비밀번호'
          type='password'
          autoComplete='new-password'
          maxLength={64}
          placeholder='비밀번호 입력'
          {...field('password')}
        />
        <TextField
          label='비밀번호 확인'
          type='password'
          autoComplete='new-password'
          maxLength={64}
          placeholder='한 번 더 입력해주세요'
          {...field('passwordConfirm')}
        />
        {error && (
          <p role='alert' className='px-1 text-body3-m-150 text-pink-400'>
            {getErrorMessage(error)}
          </p>
        )}
        <Button type='submit' size='lg' disabled={isPending} className='mt-2.5'>
          가입하기
        </Button>
        <Link to='/sign-in' className='text-center text-body2-m text-gray-400 hover:text-gray-300'>
          로그인으로 돌아가기
        </Link>
      </form>
    </>
  );
}
