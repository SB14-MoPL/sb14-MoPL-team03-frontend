import {Link} from 'react-router';
import type {UserSummary} from '@/apis/types';

export default function ConversationHeader({partner}: {partner: Pick<UserSummary, 'userId' | 'name'>}) {
  return (
    <div className='flex items-center gap-4 border-b border-gray-800 px-5 py-5 md:px-[30px]'>
      <Link to='/conversations' className='text-body3-m text-gray-300 md:hidden'>
        목록
      </Link>
      <h2 className='min-w-0 truncate text-title1-sb leading-snug'>
        <Link to={`/profiles/${partner.userId}`}>{partner.name}</Link>
      </h2>
    </div>
  );
}
