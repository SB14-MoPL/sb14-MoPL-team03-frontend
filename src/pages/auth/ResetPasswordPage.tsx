import {type FormEvent, useState} from 'react';
import {Link} from 'react-router';
import {toast} from 'sonner';
import {useResetPassword, useSignIn} from '@/apis/auth';
import {getErrorMessage, getErrorStatus, getRetryAfterSeconds} from '@/apis/client';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import {useCountdown} from './useCountdown';

const TEXT_BUTTON = 'text-center text-body2-m text-gray-400 hover:text-gray-300 disabled:opacity-60';

/** 남은 시간. 1초마다 바뀌어도 화면 낭독기가 다시 읽지 않게 timer로 둔다. */
function RemainingTime({seconds}: {seconds: number}) {
  return (
    <span role='timer' className='tabular-nums'>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}

/** 이메일로 임시 비밀번호를 받고, 이어서 그 비밀번호로 로그인한다. */
export default function ResetPasswordPage() {
  const resetPassword = useResetPassword();
  const signIn = useSignIn();
  const wait = useCountdown();
  const [email, setEmail] = useState('');
  /** 임시 비밀번호를 요청한 이메일. 있으면 로그인 단계다. */
  const [sentEmail, setSentEmail] = useState('');
  /** 다시 요청할 때까지 기다려야 하는 이메일. 제한은 이메일마다 따로다. */
  const [waitingEmail, setWaitingEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inputError, setInputError] = useState('');

  const isWaiting = wait.seconds > 0 && email.trim().toLowerCase() === waitingEmail.toLowerCase();

  const requestPassword = (target: string, onSent: () => void) => {
    setInputError('');
    signIn.reset();
    resetPassword.mutate(
      {email: target},
      {
        onSuccess: ({retryAfterSeconds}) => {
          setWaitingEmail(target);
          wait.start(retryAfterSeconds);
          onSent();
        },
        onError: error => {
          const retryAfterSeconds = getRetryAfterSeconds(error);
          if (retryAfterSeconds === 0) return;
          setWaitingEmail(target);
          wait.start(retryAfterSeconds);
        },
      },
    );
  };

  const handleRequest = (event: FormEvent) => {
    event.preventDefault();
    resetPassword.reset(); // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    const target = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(target)) return setInputError('올바른 이메일 형식이 아닙니다');
    requestPassword(target, () => setSentEmail(target));
  };

  const handleResend = () =>
    requestPassword(sentEmail, () => toast('임시 비밀번호를 다시 보냈습니다. 앞에 받은 것은 쓸 수 없습니다.'));

  const handleSignIn = (event: FormEvent) => {
    event.preventDefault();
    // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    resetPassword.reset();
    signIn.reset();
    if (!password) return setInputError('임시 비밀번호를 입력해주세요');
    setInputError('');
    // 성공하면 GuestOnly가 새 비밀번호 화면으로 보낸다.
    signIn.mutate({username: sentEmail, password});
  };

  // 429는 문구 대신 남은 시간을 보여준다.
  const isLimited = getRetryAfterSeconds(resetPassword.error) > 0;
  const resetError = isLimited || !resetPassword.error ? '' : getErrorMessage(resetPassword.error);
  const signInError =
    getErrorStatus(signIn.error) === 401
      ? '임시 비밀번호가 맞지 않거나 3분이 지났습니다. 다시 받아 주세요.'
      : signIn.error && getErrorMessage(signIn.error);
  const message = inputError || resetError || signInError;
  const errorText = message && (
    <p role='alert' className='px-1 text-body3-m-150 text-pink-400'>
      {message}
    </p>
  );
  const backLink = (
    <Link to='/sign-in' className={TEXT_BUTTON}>
      로그인으로 돌아가기
    </Link>
  );

  return (
    <>
      <h1 className='text-center text-header1-sb text-gray-100'>비밀번호 초기화</h1>
      {sentEmail ? (
        <form
          key='sign-in'
          onSubmit={handleSignIn}
          onChange={() => setInputError('')}
          noValidate
          className='flex flex-col gap-5'
        >
          <p role='status' className='text-center text-body2-m-140 text-gray-300'>
            가입된 이메일이면 임시 비밀번호를 보냈습니다.
            <br />
            3분 안에 로그인해 주세요. 기존 비밀번호도 그대로 쓸 수 있습니다.
          </p>
          <TextField
            label='임시 비밀번호'
            type='password'
            autoComplete='current-password'
            maxLength={64}
            placeholder='전달 받은 임시 비밀번호를 입력해주세요'
            value={password}
            onChange={event => setPassword(event.target.value)}
          />
          {errorText}
          <Button type='submit' size='lg' disabled={signIn.isPending} className='mt-2.5'>
            임시 비밀번호로 로그인
          </Button>
          <button
            type='button'
            onClick={handleResend}
            disabled={wait.seconds > 0 || resetPassword.isPending || signIn.isPending}
            className={TEXT_BUTTON}
          >
            임시 비밀번호 다시 받기
            {wait.seconds > 0 && (
              <>
                {' ('}
                <RemainingTime seconds={wait.seconds} /> 뒤 가능)
              </>
            )}
          </button>
          {backLink}
        </form>
      ) : (
        <form
          key='request'
          onSubmit={handleRequest}
          onChange={() => setInputError('')}
          noValidate
          className='flex flex-col gap-5'
        >
          <TextField
            label='이메일'
            type='email'
            autoComplete='email'
            maxLength={254}
            placeholder='임시 비밀번호를 받을 이메일을 입력해주세요'
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
          {isWaiting ? (
            <p role='alert' className='px-1 text-body3-m-150 text-pink-400'>
              임시 비밀번호는 3분에 한 번만 받을 수 있습니다. <RemainingTime seconds={wait.seconds} /> 뒤에 다시 요청해
              주세요.
            </p>
          ) : (
            errorText
          )}
          <Button type='submit' size='lg' disabled={isWaiting || resetPassword.isPending} className='mt-2.5'>
            비밀번호 초기화
          </Button>
          {backLink}
        </form>
      )}
    </>
  );
}
