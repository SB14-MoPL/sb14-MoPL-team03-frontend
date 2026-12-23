import {Link} from 'react-router';
import type {ContentDto} from '@/apis/types';
import starIcon from '@/assets/icons/star.svg';
import ContentTags from '@/components/ContentTags';

export default function ContentCard({content}: {content: ContentDto}) {
  return (
    <Link to={`/contents/${content.id}`} className='flex flex-col gap-3 transition-transform hover:scale-[1.02]'>
      <div className='relative aspect-2/3 overflow-hidden rounded-2xl bg-gray-900'>
        <img src={content.thumbnailUrl} alt='' loading='lazy' className='size-full object-cover' />
        {content.watcherCount > 0 && (
          <p
            aria-label={`${content.watcherCount}명 시청 중`}
            className='absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-2 text-body3-sb'
          >
            <span className='size-2 rounded-full bg-[#ff0b0b]' />
            {content.watcherCount}
          </p>
        )}
      </div>
      <h2 className='truncate pt-1.5 text-body1-b leading-snug text-gray-50'>{content.title}</h2>
      <p className='-mt-1.5 line-clamp-2 min-h-[2.75em] text-body2-m leading-snug text-gray-300'>
        {content.description}
      </p>
      <p className='flex items-center gap-0.5 text-body3-m text-gray-400'>
        <img src={starIcon} alt='평점' className='size-4' />
        {content.averageRating.toFixed(1)} ({content.reviewCount})
      </p>
      <div className='flex flex-wrap gap-1.5'>
        <ContentTags type={content.type} tags={content.tags} />
      </div>
    </Link>
  );
}
