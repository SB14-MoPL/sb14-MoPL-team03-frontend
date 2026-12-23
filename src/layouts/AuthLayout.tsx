import {Link} from 'react-router';
import logoIcon from '@/assets/icons/logo.svg';
import PageOutlet from './PageOutlet';

const BACKGROUND = [
  'radial-gradient(circle at 8% 0, #0e1a22, transparent 42%)',
  'radial-gradient(circle at 78% 18%, #241204, transparent 46%)',
  'radial-gradient(circle at 12% 100%, #0d1d13, transparent 48%)',
].join(', ');

export default function AuthLayout() {
  return (
    <div className='min-h-dvh' style={{background: BACKGROUND}}>
      <Link to='/' className='absolute top-5 left-5 md:left-[42px]' aria-label='홈'>
        <img src={logoIcon} alt='' className='size-9' />
      </Link>
      <main className='mx-auto flex w-full max-w-[540px] flex-col gap-10 px-5 pt-26 pb-15 md:gap-14'>
        <PageOutlet />
      </main>
    </div>
  );
}
