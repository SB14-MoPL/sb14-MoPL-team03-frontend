import {Link} from 'react-router';
import type {PlaylistCard} from '@/apis/types';
import ProfilePopup from '@/components/ProfilePopup';

/** 프로필의 플레이리스트 한 줄. 공통 플레이리스트 카드가 생기면 이 컴포넌트만 바꾼다. */
export default function PlaylistRow({playlist}: {playlist: PlaylistCard}) {
  const {id, title, owner, preview, videoCount, likeCount, subscriberCount} = playlist;
  return (
    <li className='relative flex items-center gap-4 border-b border-gray-800 px-2 py-3.5 hover:bg-gray-800/30'>
      <img
        src={preview.thumbnailUrl}
        alt=''
        className='aspect-video w-24 shrink-0 rounded-lg bg-gray-800 object-cover'
      />
      <div className='flex min-w-0 flex-col gap-2'>
        {/* 링크가 줄 전체를 덮고, 작성자 버튼만 그 위에 올라온다. */}
        <Link
          to={`/playlists/${id}`}
          className='truncate text-body2-sb leading-snug text-gray-50 after:absolute after:inset-0'
        >
          {title}
        </Link>
        <p className='text-body3-m-150 text-gray-400'>
          <ProfilePopup user={owner} className='relative'>
            {owner.name}
          </ProfilePopup>{' '}
          ∙ 영상 {videoCount}개 ∙ 좋아요 {likeCount} ∙ {subscriberCount}명 구독
        </p>
      </div>
    </li>
  );
}
