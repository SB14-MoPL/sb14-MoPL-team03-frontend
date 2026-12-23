import {useRef, useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useComments, useCreateComment, useDeleteComment} from '@/apis/comments';
import type {CommentDto, FindCommentsQuery} from '@/apis/types';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import InfiniteScroll from '@/components/ui/InfiniteScroll';
import SortSelect from '@/components/ui/SortSelect';
import {Empty, ErrorState, Loading} from '@/components/ui/StateMessage';
import CommentForm from './CommentForm';
import CommentItem from './CommentItem';

type SortDirection = FindCommentsQuery['sortDirection'];
const SORTS: {value: SortDirection; label: string}[] = [
  {value: 'DESCENDING', label: '최신순'},
  {value: 'ASCENDING', label: '오래된순'},
];

export default function CommentSection({playlistId}: {playlistId: string}) {
  const [sortDirection, setSortDirection] = useState<SortDirection>('DESCENDING');
  const query = useComments(playlistId, sortDirection);
  const createComment = useCreateComment(playlistId);
  const deleteComment = useDeleteComment(playlistId);
  const [deleting, setDeleting] = useState<CommentDto>();
  const listRef = useRef<HTMLDivElement>(null);
  const comments = query.data?.pages.flatMap(page => page.data) ?? [];

  // 쓴 댓글이 맨 위에 보이도록 최신순 첫 페이지로 돌아간다.
  const handleCreate = (text: string, clear: () => void) =>
    createComment.mutate(text, {
      onSuccess: () => {
        clear();
        setSortDirection('DESCENDING');
        if (listRef.current) listRef.current.scrollTop = 0;
      },
    });

  const handleDelete = (comment: CommentDto) =>
    deleteComment.mutate(comment.id, {
      onSuccess: () => toast('댓글을 삭제했습니다.'),
      onError: error => toast.error(getErrorMessage(error)),
      onSettled: () => setDeleting(undefined),
    });

  return (
    <section>
      <div className='mb-4 flex items-center justify-between'>
        <h2 className='text-title1-b'>
          댓글 <span className='text-gray-500'>{query.data?.pages[0]?.totalCount}</span>
        </h2>
        <SortSelect value={sortDirection} options={SORTS} onChange={setSortDirection} />
      </div>
      <CommentForm
        label='댓글'
        submitLabel='댓글 작성'
        isPending={createComment.isPending}
        error={createComment.error}
        onSubmit={handleCreate}
      />

      {query.isPending ? (
        <Loading />
      ) : comments.length > 0 ? (
        <InfiniteScroll query={query} boxRef={listRef} className='-mx-3 mt-2.5 max-h-[470px] px-3'>
          <ul>
            {comments.map(comment => (
              <CommentItem key={comment.id} comment={comment} onDelete={() => setDeleting(comment)} />
            ))}
          </ul>
        </InfiniteScroll>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Empty>첫 댓글을 남겨 보세요.</Empty>
      )}

      {deleting && (
        <ConfirmDialog
          title='댓글을 삭제할까요?'
          description='삭제한 댓글은 되돌릴 수 없습니다.'
          confirmLabel='삭제'
          isPending={deleteComment.isPending}
          onConfirm={() => handleDelete(deleting)}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </section>
  );
}
