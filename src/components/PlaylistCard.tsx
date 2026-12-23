import {Link} from 'react-router';
import type {PlaylistCardDto} from '@/apis/types';

interface PlaylistCardProps {
  playlist: PlaylistCardDto;
  /** 연결 작품의 제목. 플레이리스트 응답에는 작품 ID만 있어 아는 화면에서만 넘긴다. */
  contentTitle?: string;
  /** 좁은 영역에 세로로 쌓을 때 쓰는 한 줄 모양 */
  isCompact?: boolean;
}

/** 첫 영상의 미리보기와 영상 수를 보여주는 플레이리스트 카드. 누르면 상세로 간다. */
export default function PlaylistCard({playlist, contentTitle, isCompact = false}: PlaylistCardProps) {
  if (isCompact) {
    return (
      <Link to={`/playlists/${playlist.id}`} className='group flex items-center gap-3.5 py-3.5'>
        <img
          src={playlist.preview.thumbnailUrl}
          alt=''
          loading='lazy'
          className='aspect-video w-24 shrink-0 rounded-lg border border-gray-800 object-cover'
        />
        <div className='min-w-0 flex-1'>
          <h3 className='truncate text-body1-b leading-snug text-gray-50 group-hover:underline'>{playlist.title}</h3>
          <p className='text-body3-m-150 text-gray-400'>
            {playlist.owner.name} ∙ 영상 {playlist.videoCount}개 ∙ 좋아요 {playlist.likeCount}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/playlists/${playlist.id}`}
      className='flex h-[190px] flex-col justify-between rounded-3xl border border-white/20 bg-gray-950 p-6 transition-transform hover:scale-[1.02]'
    >
      <h3 className='truncate text-title1-b leading-snug text-white'>{playlist.title}</h3>
      <div className='flex items-center justify-between gap-4'>
        <div className='min-w-0'>
          {contentTitle && <p className='mb-1.5 truncate text-body2-sb leading-snug text-gray-200'>{contentTitle}</p>}
          <p className='text-body3-sb text-gray-400'>영상 {playlist.videoCount}개</p>
        </div>
        <img
          src={playlist.preview.thumbnailUrl}
          alt=''
          loading='lazy'
          className='aspect-video w-28 shrink-0 rounded-xl bg-gray-800 object-cover'
        />
      </div>
      <p className='truncate text-caption1-m leading-normal text-gray-400'>
        {playlist.owner.name} ∙ 좋아요 {playlist.likeCount} ∙ {playlist.subscriberCount}명 구독
      </p>
    </Link>
  );
}
