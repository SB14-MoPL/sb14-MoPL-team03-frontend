import {Link} from 'react-router';

/** 아직 만들지 않은 화면의 자리. 화면을 만들면 App.tsx에서 이 컴포넌트를 바꾼다. */
export default function ComingSoonPage({title}: {title: string}) {
  return (
    <div className='flex flex-col items-center gap-4 px-5 py-24 text-center'>
      <h1 className='text-header1-b'>{title}</h1>
      <p className='text-body2-m text-gray-400'>준비 중입니다.</p>
      <Link to='/' className='text-body2-m text-gray-200 underline underline-offset-4'>
        처음으로 돌아가기
      </Link>
    </div>
  );
}
