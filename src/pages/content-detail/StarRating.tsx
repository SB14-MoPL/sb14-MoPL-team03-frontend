import clsx from 'clsx';
import starIcon from '@/assets/icons/star.svg';

const SCORES = [1, 2, 3, 4, 5];
const starClass = (isOn: boolean) => clsx(!isOn && 'opacity-35 grayscale');

/** 평점을 별로 보여준다. */
export function StarRating({rating}: {rating: number}) {
  return (
    <span role='img' aria-label={`${rating}점`} className='flex'>
      {SCORES.map(score => (
        <img key={score} src={starIcon} alt='' className={clsx('size-[18px]', starClass(score <= rating))} />
      ))}
    </span>
  );
}

/** 별을 눌러 1~5점을 고른다. 0은 아직 고르지 않은 상태다. */
export function StarRatingInput({value, onChange}: {value: number; onChange: (rating: number) => void}) {
  return (
    <div role='group' aria-label='별점' className='flex'>
      {SCORES.map(score => (
        <button
          key={score}
          type='button'
          aria-label={`${score}점`}
          aria-pressed={score === value}
          onClick={() => onChange(score)}
        >
          <img src={starIcon} alt='' className={clsx('size-7', starClass(score <= value))} />
        </button>
      ))}
    </div>
  );
}
