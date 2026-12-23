import clsx from 'clsx';
import type {ContentType} from '@/apis/types';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';

const FILTERS: {value: ContentType | undefined; label: string}[] = [
  {value: undefined, label: '전체'},
  {value: 'movie', label: CONTENT_TYPE_LABELS.movie},
  {value: 'tvSeries', label: CONTENT_TYPE_LABELS.tvSeries},
  {value: 'sport', label: CONTENT_TYPE_LABELS.sport},
];

interface ContentTypeFilterProps {
  value: ContentType | undefined;
  onChange: (type: ContentType | undefined) => void;
  /** '전체'도 고를 수 있는지 */
  hasAll?: boolean;
}

/** 작품 유형으로 목록을 거르는 버튼 묶음 */
export default function ContentTypeFilter({value: selected, onChange, hasAll = true}: ContentTypeFilterProps) {
  return (
    <div role='group' aria-label='작품 유형' className='flex items-center gap-2'>
      {FILTERS.filter(({value}) => hasAll || value).map(({value, label}) => (
        <button
          key={label}
          type='button'
          aria-pressed={selected === value}
          onClick={() => onChange(value)}
          className={clsx(
            'h-[30px] rounded-full px-3 text-body3-b transition-colors',
            selected === value ? 'bg-gray-100 text-gray-950' : 'text-gray-400 hover:text-gray-300',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
