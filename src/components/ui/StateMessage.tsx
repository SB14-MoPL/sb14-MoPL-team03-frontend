import type {ReactNode} from 'react';
import {getErrorMessage} from '@/apis/client';
import Button from './Button';

const BOX = 'flex flex-col items-center gap-4 px-5 py-10 text-center text-body2-m-140 text-gray-400';

export function Loading() {
  return (
    <p role='status' className={BOX}>
      불러오는 중…
    </p>
  );
}

export function Empty({children}: {children: ReactNode}) {
  return <p className={BOX}>{children}</p>;
}

export function ErrorState({error, onRetry}: {error: unknown; onRetry: () => void}) {
  return (
    <div role='alert' className={BOX}>
      {getErrorMessage(error)}
      <Button variant='secondary' onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
