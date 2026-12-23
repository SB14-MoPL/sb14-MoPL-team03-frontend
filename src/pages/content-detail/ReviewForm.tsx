import {type FormEvent, useState} from 'react';
import {getErrorMessage} from '@/apis/client';
import {useCreateReview, useUpdateReview} from '@/apis/reviews';
import type {ReviewDto} from '@/apis/types';
import Button from '@/components/ui/Button';
import {StarRatingInput} from './StarRating';

const MAX_LENGTH = 1000;

interface ReviewFormProps {
  contentId: string;
  /** 넘기면 수정, 비우면 작성 */
  review?: ReviewDto;
  onDone: () => void;
}

export default function ReviewForm({contentId, review, onDone}: ReviewFormProps) {
  const createReview = useCreateReview();
  const updateReview = useUpdateReview();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [text, setText] = useState(review?.text ?? '');
  const [inputError, setInputError] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    createReview.reset();
    updateReview.reset();
    if (rating === 0) return setInputError('별점을 선택해주세요');
    if (!text.trim()) return setInputError('리뷰 내용을 작성해주세요');
    setInputError('');
    const request = {rating, text: text.trim()};
    if (review) updateReview.mutate({reviewId: review.id, ...request}, {onSuccess: onDone});
    else createReview.mutate({contentId, ...request}, {onSuccess: onDone});
  };

  const error = createReview.error ?? updateReview.error;
  const message = inputError || (error && getErrorMessage(error));

  return (
    <form onSubmit={handleSubmit} onChange={() => setInputError('')} className='flex flex-col gap-5'>
      <StarRatingInput
        value={rating}
        onChange={score => {
          setRating(score);
          setInputError('');
        }}
      />
      <textarea
        aria-label='리뷰 내용'
        placeholder='리뷰를 작성해주세요'
        maxLength={MAX_LENGTH}
        value={text}
        onChange={event => setText(event.target.value)}
        className='h-[110px] w-full resize-none rounded-xl border-[1.5px] border-gray-700 bg-gray-800/50 px-5 py-3.5 text-body2-m-140 text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
      />
      <span className='self-end text-body3-m text-gray-400 tabular-nums'>
        {text.length}/{MAX_LENGTH}
      </span>
      {message && (
        <p role='alert' className='text-body3-m-150 text-pink-400'>
          {message}
        </p>
      )}
      <div className='flex justify-end gap-2'>
        <Button variant='secondary' onClick={onDone}>
          취소
        </Button>
        <Button type='submit' disabled={createReview.isPending || updateReview.isPending}>
          {review ? '수정' : '등록'}
        </Button>
      </div>
    </form>
  );
}
