import type {ReviewDto} from '@/apis/types';
import Avatar from '@/components/Avatar';
import ProfilePopup from '@/components/ProfilePopup';
import Button from '@/components/ui/Button';
import {useAuthStore} from '@/stores/authStore';
import {StarRating} from './StarRating';

interface ReviewItemProps {
  review: ReviewDto;
  isMine: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export default function ReviewItem({review, isMine, onEdit, onDelete}: ReviewItemProps) {
  const isAdmin = useAuthStore(state => state.user?.role === 'ADMIN');
  const owner = isMine ? '내 리뷰' : `${review.author.name}님 리뷰`;

  return (
    <li className='flex flex-col gap-2.5 border-b border-gray-800 py-[18px]'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <ProfilePopup user={review.author} className='flex items-center gap-1.5 text-body2-sb text-gray-300'>
          <Avatar imageUrl={review.author.profileImageUrl} className='size-5' />
          {review.author.name}
        </ProfilePopup>
        <span className='flex items-center gap-2'>
          <StarRating rating={review.rating} />
          {(isMine || isAdmin) && (
            <>
              <Button variant='secondary' aria-label={`${owner} 수정`} onClick={onEdit}>
                수정
              </Button>
              <Button variant='secondary' aria-label={`${owner} 삭제`} onClick={onDelete}>
                삭제
              </Button>
            </>
          )}
        </span>
      </div>
      <p className='text-body2-m-140 wrap-anywhere whitespace-pre-wrap text-gray-100'>{review.text}</p>
    </li>
  );
}
