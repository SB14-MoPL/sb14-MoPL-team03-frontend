import {type FormEvent, useState} from 'react';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useUpdatePlaylist} from '@/apis/playlists';
import type {PlaylistDto} from '@/apis/types';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import TextAreaField from '@/components/ui/TextAreaField';
import TextField from '@/components/ui/TextField';

export default function EditPlaylistDialog({playlist, onClose}: {playlist: PlaylistDto; onClose: () => void}) {
  const updatePlaylist = useUpdatePlaylist(playlist.id);
  const [title, setTitle] = useState(playlist.title);
  const [description, setDescription] = useState(playlist.description);
  const [inputError, setInputError] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    updatePlaylist.reset(); // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    const request = {title: title.trim(), description: description.trim()};
    if (!request.title || !request.description) return setInputError('제목과 설명을 모두 입력해주세요.');
    if (request.title === playlist.title && request.description === playlist.description) {
      return setInputError('바뀐 내용이 없습니다.');
    }
    setInputError('');
    updatePlaylist.mutate(request, {
      onSuccess: () => {
        toast('플레이리스트가 수정되었습니다.');
        onClose();
      },
    });
  };

  const message = inputError || (updatePlaylist.error && getErrorMessage(updatePlaylist.error));

  return (
    <Dialog title='플레이리스트 수정' onClose={onClose}>
      <form onSubmit={handleSubmit} onChange={() => setInputError('')} className='flex flex-col gap-5'>
        <TextField
          label='제목'
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={50}
          showCount
        />
        <TextAreaField
          label='설명'
          value={description}
          onChange={event => setDescription(event.target.value)}
          maxLength={500}
        />
        {message && (
          <p role='alert' className='text-body3-m-150 text-pink-400'>
            {message}
          </p>
        )}
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={onClose}>
            취소
          </Button>
          <Button type='submit' disabled={updatePlaylist.isPending}>
            저장
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
