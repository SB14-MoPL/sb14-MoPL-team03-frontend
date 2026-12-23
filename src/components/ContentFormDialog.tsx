import {type FormEvent, type ReactNode, useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useCreateContent, useUpdateContent} from '@/apis/contents';
import type {ContentDto, ContentType} from '@/apis/types';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import {CONTENT_TYPE_LABELS} from './contentType';

const TITLE_MAX_LENGTH = 100;
const DESCRIPTION_MAX_LENGTH = 1000;
const TAGS_MAX_LENGTH = 100;
const INPUT =
  'w-full rounded-xl border-[1.5px] border-gray-700 bg-gray-800/50 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none disabled:opacity-60';

/** 쉼표로 나눈 태그. 빈 칸과 같은 태그는 뺀다. */
const parseTags = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map(tag => tag.trim())
      .filter(Boolean),
  ),
];

function Field({label, count, children}: {label: string; count?: string; children: ReactNode}) {
  return (
    <label className='flex flex-col gap-2.5'>
      <span className='flex justify-between px-1 text-body3-sb text-gray-300'>
        {label}
        {count && (
          <span aria-hidden className='text-body3-m text-gray-400 tabular-nums'>
            {count}
          </span>
        )}
      </span>
      {children}
    </label>
  );
}

interface ContentFormDialogProps {
  /** 넘기면 수정, 비우면 등록 */
  content?: ContentDto;
  onClose: () => void;
}

/** 관리자의 작품 등록·수정 창 */
export default function ContentFormDialog({content, onClose}: ContentFormDialogProps) {
  const createContent = useCreateContent();
  const updateContent = useUpdateContent();
  const [title, setTitle] = useState(content?.title ?? '');
  const [description, setDescription] = useState(content?.description ?? '');
  const [type, setType] = useState<ContentType>(content?.type ?? 'movie');
  const [tags, setTags] = useState(content?.tags.join(', ') ?? '');
  const [thumbnail, setThumbnail] = useState<File>();
  const [inputError, setInputError] = useState('');

  const isPending = createContent.isPending || updateContent.isPending;
  const error = createContent.error ?? updateContent.error;
  const message = inputError || (error && getErrorMessage(error));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    createContent.reset();
    updateContent.reset();
    if (!title.trim() || !description.trim()) return setInputError('제목과 설명을 모두 입력해주세요.');
    setInputError('');
    const request = {title: title.trim(), description: description.trim(), tags: parseTags(tags)};
    const finish = (text: string) => () => {
      toast.success(text);
      onClose();
    };
    if (content) {
      updateContent.mutate(
        {contentId: content.id, request, thumbnail},
        {onSuccess: finish('콘텐츠가 수정되었습니다.')},
      );
    } else {
      createContent.mutate({request: {type, ...request}, thumbnail}, {onSuccess: finish('콘텐츠가 등록되었습니다.')});
    }
  };

  return (
    <Dialog title={content ? '콘텐츠 수정' : '콘텐츠 등록'} onClose={() => !isPending && onClose()}>
      <form onSubmit={handleSubmit} onChange={() => setInputError('')} className='flex flex-col gap-4'>
        <Field label='제목 *' count={`${title.length}/${TITLE_MAX_LENGTH}`}>
          <input
            value={title}
            onChange={event => setTitle(event.target.value)}
            maxLength={TITLE_MAX_LENGTH}
            placeholder='제목을 입력해주세요'
            className={`h-[54px] ${INPUT}`}
          />
        </Field>
        <Field label='설명 *' count={`${description.length}/${DESCRIPTION_MAX_LENGTH}`}>
          <textarea
            value={description}
            onChange={event => setDescription(event.target.value)}
            maxLength={DESCRIPTION_MAX_LENGTH}
            placeholder='설명을 입력해주세요'
            className={`h-[110px] resize-none py-3.5 leading-[1.4] ${INPUT}`}
          />
        </Field>
        <Field label='콘텐츠 유형 *'>
          <select
            value={type}
            onChange={event => setType(event.target.value as ContentType)}
            disabled={!!content}
            className={`h-[54px] ${INPUT}`}
          >
            {Object.entries(CONTENT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label='태그'>
          <input
            value={tags}
            onChange={event => setTags(event.target.value)}
            maxLength={TAGS_MAX_LENGTH}
            placeholder='쉼표로 나눠 입력'
            className={`h-[54px] ${INPUT}`}
          />
        </Field>
        <Field label='썸네일 이미지 (선택)'>
          <input
            type='file'
            accept='image/*'
            onChange={event => setThumbnail(event.target.files?.[0])}
            className='peer sr-only'
          />
          <span className='grid h-[74px] cursor-pointer place-items-center rounded-xl border-[1.5px] border-dashed border-gray-700 px-5 text-center text-body3-m-150 text-gray-400 peer-focus-visible:border-pink-600'>
            <span className='line-clamp-2 break-all'>{thumbnail?.name ?? '이미지 선택'}</span>
          </span>
        </Field>
        {message && (
          <p role='alert' className='text-body3-m-150 text-pink-400'>
            {message}
          </p>
        )}
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={onClose} disabled={isPending}>
            취소
          </Button>
          <Button type='submit' disabled={isPending}>
            {content ? '수정' : '등록'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
