import {type FormEvent, useState} from 'react';
import {Link} from 'react-router';
import {toast} from 'sonner';
import {useSignIn} from '@/apis/auth';
import {getErrorMessage} from '@/apis/client';
import googleIcon from '@/assets/icons/google.svg';
import kakaoIcon from '@/assets/icons/kakao.svg';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';

const SOCIAL_BUTTON =
  'flex h-14 w-full items-center justify-center gap-1.5 rounded-full bg-gray-800/50 text-body2-sb text-gray-200';
const showComingSoon = () => toast('준비 중인 기능입니다.');

export default function SignInPage() {
  const {mutate: signIn, isPending, error, reset} = useSignIn();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inputError, setInputError] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    reset(); // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    if (!email.trim()) return setInputError('이메일을 입력해주세요');
    if (!password) return setInputError('비밀번호를 입력해주세요');
    setInputError('');
    // 성공하면 GuestOnly가 다음 화면으로 보낸다.
    signIn({username: email.trim(), password});
  };

  const message = inputError || (error && getErrorMessage(error));

  return (
    <>
      <h1 className='text-center text-header1-sb text-gray-100'>모두의 플리에 로그인하세요</h1>
      <div>
        <form onSubmit={handleSubmit} onChange={() => setInputError('')} noValidate className='flex flex-col gap-5'>
          <TextField
            label='이메일'
            type='email'
            autoComplete='email'
            maxLength={254}
            placeholder='이메일 입력'
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
          <TextField
            label='비밀번호'
            type='password'
            autoComplete='current-password'
            maxLength={64}
            placeholder='비밀번호 입력'
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
          {message && (
            <p role='alert' className='px-1 text-body3-m-150 text-pink-400'>
              {message}
            </p>
          )}
          <Button type='submit' size='lg' disabled={isPending} className='mt-2.5'>
            로그인
          </Button>
          <Link to='/reset-password' className='text-center text-body2-m text-gray-400 hover:text-gray-300'>
            비밀번호를 잊으셨나요?
          </Link>
        </form>
        <div className='flex items-center gap-3 py-6 text-body2-m text-gray-500'>
          <hr className='flex-1 border-gray-900' />
          or
          <hr className='flex-1 border-gray-900' />
        </div>
        <div className='flex flex-col gap-5'>
          <button type='button' onClick={showComingSoon} className={SOCIAL_BUTTON}>
            <img src={googleIcon} alt='' className='size-5' />
            구글로 시작하기
          </button>
          <button type='button' onClick={showComingSoon} className={SOCIAL_BUTTON}>
            <img src={kakaoIcon} alt='' className='size-5' />
            카카오 시작하기
          </button>
        </div>
        <p className='mt-10 text-center text-body2-m text-gray-400'>
          계정이 없으신가요?{' '}
          <Link to='/sign-up' className='text-gray-200 underline'>
            회원가입
          </Link>
        </p>
      </div>
    </>
  );
}
