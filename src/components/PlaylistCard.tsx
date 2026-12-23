import {Link} from 'react-router';
import type {PlaylistCardDto} from '@/apis/types';
import ProfilePopup from './ProfilePopup';

interface PlaylistCardProps {
  playlist: PlaylistCardDto;
  /** 연결 작품의 제목. 플레이리스트 응답에는 작품 ID만 있어 아는 화면에서만 넘긴다. */
  contentTitle?: string;
  /** 좁은 영역에 세로로 쌓을 때 쓰는 한 줄 모양 */
  isCompact?: boolean;
  /** 한 줄 모양에서 구독자 수도 보여줄지 */
  showsSubscribers?: boolean;
}

// 제목 링크가 카드 전체를 덮는다. 작성자 버튼은 링크 안에 넣지 않고 그 위에 올린다.
const CARD_LINK = 'after:absolute after:inset-0';

/** 첫 영상의 미리보기와 영상 수를 보여주는 플레이리스트 카드. 누르면 상세로 간다. */
export default function PlaylistCard({playlist, contentTitle, isCompact, showsSubscribers}: PlaylistCardProps) {
  const {id, title, owner, preview, videoCount, likeCount, subscriberCount} = playlist;
  const path = `/playlists/${id}`;
  const ownerName = (
    <ProfilePopup user={owner} className='relative'>
      {owner.name}
    </ProfilePopup>
  );

  if (isCompact) {
    return (
      <div className='group relative flex items-center gap-3.5 py-3.5'>
        <img
          src={preview.thumbnailUrl}
          alt=''
          loading='lazy'
          className='aspect-video w-24 shrink-0 rounded-lg border border-gray-800 object-cover'
        />
        <div className='min-w-0 flex-1'>
          <h3 className='truncate text-body1-b leading-snug text-gray-50 group-hover:underline'>
            <Link to={path} className={CARD_LINK}>
              {title}
            </Link>
          </h3>
          <p className='text-body3-m-150 text-gray-400'>
            {ownerName} ∙ 영상 {videoCount}개 ∙ 좋아요 {likeCount}
            {showsSubscribers && ` ∙ ${subscriberCount}명 구독`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className='relative flex h-[190px] flex-col justify-between rounded-3xl border border-white/20 bg-gray-950 p-6 transition-transform hover:scale-[1.02]'>
      <h3 className='truncate text-title1-b leading-snug text-white'>
        <Link to={path} className={CARD_LINK}>
          {title}
        </Link>
      </h3>
      <div className='flex items-center justify-between gap-4'>
        <div className='min-w-0'>
          {contentTitle && <p className='mb-1.5 truncate text-body2-sb leading-snug text-gray-200'>{contentTitle}</p>}
          <p className='text-body3-sb text-gray-400'>영상 {videoCount}개</p>
        </div>
        <img
          src={preview.thumbnailUrl}
          alt=''
          loading='lazy'
          className='aspect-video w-28 shrink-0 rounded-xl bg-gray-800 object-cover'
        />
      </div>
      <p className='truncate text-caption1-m leading-normal text-gray-400'>
        {ownerName} ∙ 좋아요 {likeCount} ∙ {subscriberCount}명 구독
      </p>
    </div>
  );
}
