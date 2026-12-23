import {type FormEvent, useState} from 'react';
import {useNavigate} from 'react-router';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useCheckVideo, useCreatePlaylist} from '@/apis/playlists';
import type {ContentDto} from '@/apis/types';
import {formatDuration} from '@/components/formatDuration';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import TextAreaField from '@/components/ui/TextAreaField';
import TextField from '@/components/ui/TextField';

/** 보고 있는 작품의 플레이리스트를 첫 영상과 함께 만든다. */
export default function CreatePlaylistDialog({content, onClose}: {content: ContentDto; onClose: () => void}) {
  const navigate = useNavigate();
  const checkVideo = useCheckVideo();
  const createPlaylist = useCreatePlaylist();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState('');
  const [formError, setFormError] = useState('');

  const url = link.trim();
  // 확인한 뒤 링크를 바꾸면 다시 확인해야 한다.
  const isChecked = checkVideo.variables === url;
  const video = isChecked ? checkVideo.data : undefined;
  const linkMessage = linkError || (isChecked && checkVideo.error ? getErrorMessage(checkVideo.error) : '');
  const formMessage = formError || (createPlaylist.error ? getErrorMessage(createPlaylist.error) : '');

  const handleCheck = () => {
    if (!url) return setLinkError('유튜브 링크를 입력해 주세요.');
    setLinkError('');
    checkVideo.mutate(url);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    createPlaylist.reset(); // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    if (!title.trim() || !description.trim()) return setFormError('제목과 설명을 모두 입력해주세요.');
    setFormError('');
    if (!video) return setLinkError('첫 영상의 링크를 확인해 주세요.');
    createPlaylist.mutate(
      {contentId: content.id, title: title.trim(), description: description.trim(), url},
      {
        onSuccess: playlist => {
          toast('플레이리스트를 만들었습니다.');
          void navigate(`/playlists/${playlist.id}`);
        },
      },
    );
  };

  return (
    <Dialog title='새 플레이리스트' onClose={onClose}>
      <form onSubmit={handleSubmit} onChange={() => setFormError('')} className='flex flex-col gap-5'>
        <p className='text-body3-m-150 text-gray-400'>연결 작품: {content.title}</p>
        <TextField
          label='제목'
          placeholder='제목을 입력해주세요'
          value={title}
          onChange={event => setTitle(event.target.value)}
          maxLength={50}
          showCount
        />
        <TextAreaField
          label='설명'
          placeholder='설명을 입력해주세요'
          value={description}
          onChange={event => setDescription(event.target.value)}
          maxLength={500}
        />
        <div className='flex items-start gap-2'>
          <div className='min-w-0 flex-1'>
            <TextField
              label='첫 영상'
              placeholder='유튜브 링크를 붙여 넣으세요'
              value={link}
              onChange={event => {
                setLink(event.target.value);
                setLinkError('');
              }}
              maxLength={500}
              error={linkMessage}
            />
          </div>
          <Button
            variant='secondary'
            onClick={handleCheck}
            disabled={checkVideo.isPending}
            className='mt-6 h-[54px] rounded-xl px-[18px]'
          >
            확인
          </Button>
        </div>
        {video && (
          <div className='flex items-center gap-3.5'>
            <img src={video.thumbnailUrl} alt='' className='aspect-video w-24 shrink-0 rounded-lg object-cover' />
            <div className='min-w-0'>
              <p className='text-body2-sb leading-snug text-gray-50'>{video.title}</p>
              <p className='text-body3-m-150 text-gray-400'>
                {video.channel} ∙ {formatDuration(video.durationSeconds)}
              </p>
            </div>
          </div>
        )}
        {formMessage && (
          <p role='alert' className='text-body3-m-150 text-pink-400'>
            {formMessage}
          </p>
        )}
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={onClose}>
            취소
          </Button>
          <Button type='submit' disabled={createPlaylist.isPending}>
            만들기
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
