import {useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useDeleteReview, useReviews} from '@/apis/reviews';
import type {ContentDetailDto, ReviewDto} from '@/apis/types';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import ReviewForm from './ReviewForm';
import ReviewItem from './ReviewItem';

/** 창 안에서 목록, 작성·수정, 삭제 확인을 오간다. */
type View = {name: 'list'} | {name: 'form'; review?: ReviewDto} | {name: 'delete'; review: ReviewDto};

export default function ReviewDialog({content, onClose}: {content: ContentDetailDto; onClose: () => void}) {
  const {myReview} = content;
  const query = useReviews(content.id);
  const {mutate: deleteReview, isPending: isDeleting} = useDeleteReview();
  const [view, setView] = useState<View>({name: 'list'});
  const showList = () => setView({name: 'list'});

  if (view.name === 'form') {
    const {review} = view;
    const isMine = !review || review.id === myReview?.id;
    const title = !review ? '리뷰 작성하기' : isMine ? '리뷰 수정하기' : `${review.author.name}님의 리뷰 수정하기`;
    return (
      <Dialog title={title} onClose={onClose} isWide>
        <ReviewForm contentId={content.id} review={review} onDone={showList} />
      </Dialog>
    );
  }

  if (view.name === 'delete') {
    const handleDelete = () =>
      deleteReview(view.review.id, {
        onSuccess: showList,
        onError: error => toast.error(getErrorMessage(error)),
      });
    return (
      <Dialog title='리뷰 삭제' onClose={onClose}>
        <p className='text-body2-m-140 text-gray-300'>정말 삭제하시겠습니까?</p>
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={showList} disabled={isDeleting}>
            취소
          </Button>
          <Button onClick={handleDelete} disabled={isDeleting}>
            삭제
          </Button>
        </div>
      </Dialog>
    );
  }

  // 내 리뷰는 맨 위에 따로 보여주므로 목록에서는 뺀다.
  const reviews = query.data?.pages.flatMap(page => page.data).filter(review => review.id !== myReview?.id) ?? [];
  const renderItem = (review: ReviewDto) => (
    <ReviewItem
      key={review.id}
      review={review}
      isMine={review.id === myReview?.id}
      onEdit={() => setView({name: 'form', review})}
      onDelete={() => setView({name: 'delete', review})}
    />
  );

  return (
    <Dialog title={`리뷰 ${content.reviewCount}`} onClose={onClose} isWide>
      {query.isPending ? (
        <Loading />
      ) : query.data ? (
        <InfiniteScroll query={query} className='max-h-[390px]'>
          {myReview && (
            <section>
              <h3 className='text-body3-b text-pink-400'>내 리뷰</h3>
              <ul>{renderItem(myReview)}</ul>
            </section>
          )}
          <ul>{reviews.map(renderItem)}</ul>
          {content.reviewCount === 0 && <Empty>아직 리뷰가 없습니다.</Empty>}
        </InfiniteScroll>
      ) : (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      )}
      {myReview && <p className='text-body3-m text-gray-400'>작품마다 리뷰를 한 개만 쓸 수 있습니다.</p>}
      <div className='flex justify-end gap-2'>
        <Button variant='secondary' onClick={onClose}>
          닫기
        </Button>
        {!myReview && <Button onClick={() => setView({name: 'form'})}>리뷰 작성하기</Button>}
      </div>
    </Dialog>
  );
}
