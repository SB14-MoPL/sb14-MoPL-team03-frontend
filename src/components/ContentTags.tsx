import type {ContentDto, ContentType} from '@/apis/types';
import {CONTENT_TYPE_LABELS} from '@/components/contentType';

const TAG = 'flex h-[26px] shrink-0 items-center rounded-full bg-gray-800 px-2 text-body3-m text-gray-300';

/** 작품 유형과 태그 */
export default function ContentTags({type, tags}: {type: ContentType; tags: ContentDto['tags']}) {
  return (
    <>
      {/* 태그가 유형 이름과 같을 수 있어 순서를 key로 쓴다. */}
      {[CONTENT_TYPE_LABELS[type], ...tags].map((tag, index) => (
        <span key={index} className={TAG}>
          {tag}
        </span>
      ))}
    </>
  );
}
