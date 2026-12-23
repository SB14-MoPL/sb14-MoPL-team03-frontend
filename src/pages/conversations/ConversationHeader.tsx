import {Link} from 'react-router';
import type {UserSummary} from '@/apis/types';
import ProfilePopup from '@/components/ProfilePopup';

export default function ConversationHeader({partner}: {partner: UserSummary}) {
  return (
    <div className='flex items-center gap-4 border-b border-gray-800 px-5 py-5 md:px-[30px]'>
      <Link to='/conversations' className='text-body3-m text-gray-300 md:hidden'>
        목록
      </Link>
      <h2 className='min-w-0 truncate text-title1-sb leading-snug'>
        <ProfilePopup user={partner}>{partner.name}</ProfilePopup>
      </h2>
    </div>
  );
}
