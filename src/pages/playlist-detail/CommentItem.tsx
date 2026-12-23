import {useState} from 'react';
import {toast} from 'sonner';
import {useUpdateComment} from '@/apis/comments';
import type {CommentDto} from '@/apis/types';
import Avatar from '@/components/Avatar';
import ProfilePopup from '@/components/ProfilePopup';
import {timeAgo} from '@/components/timeAgo';
import Button from '@/components/ui/Button';
import {useAuthStore} from '@/stores/authStore';
import CommentForm from './CommentForm';

/** 댓글 하나. 작성자와 관리자는 그 자리에서 고치고 삭제할 수 있다. */
export default function CommentItem({comment, onDelete}: {comment: CommentDto; onDelete: () => void}) {
  const user = useAuthStore(state => state.user);
  const updateComment = useUpdateComment(comment.playlistId);
  const [isEditing, setIsEditing] = useState(false);
  const isMine = comment.author.userId === user?.id;
  const canEdit = isMine || user?.role === 'ADMIN';
  const owner = isMine ? '내 댓글' : `${comment.author.name}님 댓글`;

  const handleUpdate = (text: string) =>
    updateComment.mutate(
      {commentId: comment.id, text},
      {
        onSuccess: () => {
          toast('댓글을 수정했습니다.');
          setIsEditing(false);
        },
      },
    );

  return (
    <li className='flex flex-col gap-2.5 border-b border-gray-900 py-[18px]'>
      <div className='flex min-h-[34px] flex-wrap items-center gap-2'>
        <ProfilePopup user={comment.author} className='flex items-center gap-1.5 text-body2-sb text-gray-300'>
          <Avatar imageUrl={comment.author.profileImageUrl} className='size-5' />
          {comment.author.name}
        </ProfilePopup>
        <time dateTime={comment.createdAt} className='flex-1 text-caption1-m text-gray-400'>
          {timeAgo(comment.createdAt)}
        </time>
        {canEdit && !isEditing && (
          <>
            <Button variant='secondary' aria-label={`${owner} 수정`} onClick={() => setIsEditing(true)}>
              수정
            </Button>
            <Button variant='secondary' aria-label={`${owner} 삭제`} onClick={onDelete}>
              삭제
            </Button>
          </>
        )}
      </div>
      {isEditing ? (
        <CommentForm
          label='댓글 수정'
          initialText={comment.text}
          submitLabel='저장'
          isPending={updateComment.isPending}
          error={updateComment.error}
          onSubmit={handleUpdate}
          autoFocus
        >
          <Button
            variant='secondary'
            className='h-[54px] rounded-xl px-[18px]'
            disabled={updateComment.isPending}
            onClick={() => {
              updateComment.reset();
              setIsEditing(false);
            }}
          >
            취소
          </Button>
        </CommentForm>
      ) : (
        <p className='text-body2-m-140 wrap-anywhere whitespace-pre-wrap text-gray-100'>{comment.text}</p>
      )}
    </li>
  );
}
