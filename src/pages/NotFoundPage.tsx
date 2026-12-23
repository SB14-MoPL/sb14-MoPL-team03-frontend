import {Link} from 'react-router';

export default function NotFoundPage() {
  return (
    <main className='flex flex-col items-center gap-6 px-5 py-32 text-center'>
      <h1 className='text-header1-b'>페이지를 찾을 수 없습니다</h1>
      <Link to='/' className='text-body2-m text-gray-200 underline underline-offset-4'>
        처음으로 돌아가기
      </Link>
    </main>
  );
}
