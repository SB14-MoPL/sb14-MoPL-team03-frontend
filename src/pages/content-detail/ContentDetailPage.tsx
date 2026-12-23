import {useState} from 'react';
import {useLocation, useParams} from 'react-router';
import {useContent} from '@/apis/contents';
import starIcon from '@/assets/icons/star.svg';
import ContentTags from '@/components/ContentTags';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import RelatedPlaylists from './RelatedPlaylists';
import ReviewDialog from './ReviewDialog';

const PANEL = 'rounded-2xl border border-gray-900 bg-gray-800/40 px-5 py-6 md:px-[30px]';

export default function ContentDetailPage() {
  const {contentId = ''} = useParams();
  const {data: content, isPending, error, refetch} = useContent(contentId);
  // 리뷰 창에서 프로필 팝업을 거쳐 다른 작품으로 가면 창이 닫히도록, 창을 연 위치를 기억한다.
  const {key: locationKey} = useLocation();
  const [reviewOpenedAt, setReviewOpenedAt] = useState<string>();

  if (isPending) return <Loading />;
  if (!content) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <div className='flex flex-col gap-8 px-5 pt-6 pb-28 md:px-10 md:pt-11 lg:flex-row lg:gap-10 xl:px-[50px]'>
      <div className='flex w-full max-w-[376px] shrink-0 flex-col gap-3 max-lg:mx-auto lg:w-[300px] xl:w-[376px]'>
        <img
          src={content.thumbnailUrl}
          alt=''
          className='mb-2 aspect-2/3 w-full rounded-2xl border border-gray-800 object-cover'
        />
        <h1 className='text-header1-sb leading-snug text-gray-50'>{content.title}</h1>
        <button
          type='button'
          onClick={() => setReviewOpenedAt(locationKey)}
          className='flex items-center gap-0.5 self-start py-1 text-caption1-m text-gray-300 underline underline-offset-3 hover:opacity-80'
        >
          <img src={starIcon} alt='평점' className='size-3.5' />
          {content.averageRating.toFixed(1)} ({content.reviewCount}) 리뷰 보기
        </button>
        <div className='flex flex-wrap items-center gap-1.5'>
          <ContentTags type={content.type} tags={content.tags} />
        </div>
        <p className='text-body3-m-150 whitespace-pre-wrap text-gray-200'>{content.description}</p>
      </div>

      <div className='flex min-w-0 flex-1 flex-col gap-[22px]'>
        <section className={PANEL}>
          <h2 className='text-title1-b text-gray-50'>활성 시청룸</h2>
          <Empty>준비 중입니다.</Empty>
        </section>
        <section className={PANEL}>
          <RelatedPlaylists key={content.id} content={content} />
        </section>
      </div>

      {reviewOpenedAt === locationKey && (
        <ReviewDialog content={content} onClose={() => setReviewOpenedAt(undefined)} />
      )}
    </div>
  );
}
