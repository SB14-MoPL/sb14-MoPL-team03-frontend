import {type FormEvent, useState} from 'react';
import {useNavigate} from 'react-router';
import {toast} from 'sonner';
import {getErrorMessage} from '@/apis/client';
import {useCheckVideo, useCreatePlaylist} from '@/apis/playlists';
import type {ContentDto, VideoDto} from '@/apis/types';
import {formatDuration} from '@/components/formatDuration';
import Button from '@/components/ui/Button';
import Dialog from '@/components/ui/Dialog';
import TextAreaField from '@/components/ui/TextAreaField';
import TextField from '@/components/ui/TextField';

/** 보고 있는 작품의 플레이리스트를 영상과 함께 만든다. 링크를 추가할 때마다 영상이 아래에 쌓인다. */
export default function CreatePlaylistDialog({content, onClose}: {content: ContentDto; onClose: () => void}) {
  const navigate = useNavigate();
  const checkVideo = useCheckVideo();
  const createPlaylist = useCreatePlaylist();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [link, setLink] = useState('');
  const [videos, setVideos] = useState<{url: string; video: VideoDto}[]>([]);
  const [linkError, setLinkError] = useState('');
  const [formError, setFormError] = useState('');

  const linkMessage = linkError || (checkVideo.error ? getErrorMessage(checkVideo.error) : '');
  const formMessage = formError || (createPlaylist.error ? getErrorMessage(createPlaylist.error) : '');

  const handleAdd = () => {
    const url = link.trim();
    if (checkVideo.isPending || createPlaylist.isPending) return;
    checkVideo.reset();
    if (!url) return setLinkError('유튜브 링크를 입력해 주세요.');
    setLinkError('');
    checkVideo.mutate(url, {
      onSuccess: video => {
        // 주소가 달라도 같은 영상일 수 있어 영상 ID로 비교한다.
        if (videos.some(added => added.video.youtubeVideoId === video.youtubeVideoId)) {
          return setLinkError('이미 추가한 영상입니다.');
        }
        setVideos([...videos, {url, video}]);
        setLink('');
      },
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    createPlaylist.reset(); // 입력 오류를 지웠을 때 이전 서버 오류가 다시 보이지 않게 지운다
    if (!title.trim() || !description.trim()) return setFormError('제목과 설명을 모두 입력해주세요.');
    setFormError('');
    // 적어 둔 링크를 빠뜨리고 만들지 않게 한다.
    if (link.trim()) return setLinkError('입력한 링크를 추가하거나 지워 주세요.');
    const [first, ...rest] = videos.map(({url}) => url);
    if (!first) return setLinkError('영상을 한 개 이상 추가해 주세요.');
    createPlaylist.mutate(
      {contentId: content.id, title: title.trim(), description: description.trim(), urls: [first, ...rest]},
      {
        onSuccess: ({playlist, failedUrls}) => {
          toast('플레이리스트를 만들었습니다.');
          if (failedUrls.length > 0) {
            const failed = videos.filter(({url}) => failedUrls.includes(url)).map(({video}) => video.title);
            toast.error(`추가하지 못한 영상이 있습니다. 여기에서 다시 추가해 주세요: ${failed.join(', ')}`);
          }
          void navigate(`/playlists/${playlist.id}`);
        },
      },
    );
  };

  return (
    <Dialog title='새 플레이리스트' onClose={() => !createPlaylist.isPending && onClose()}>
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
              label='영상'
              placeholder='유튜브 링크를 붙여 넣으세요'
              value={link}
              onChange={event => {
                setLink(event.target.value);
                setLinkError('');
                checkVideo.reset();
              }}
              onKeyDown={event => {
                if (event.key !== 'Enter') return;
                event.preventDefault(); // 만들기 대신 링크를 추가한다
                handleAdd();
              }}
              readOnly={checkVideo.isPending}
              maxLength={500}
              error={linkMessage}
            />
          </div>
          <Button
            variant='secondary'
            onClick={handleAdd}
            disabled={checkVideo.isPending || createPlaylist.isPending}
            className='mt-6 h-[54px] rounded-xl px-[18px]'
          >
            추가
          </Button>
        </div>
        {videos.length > 0 && (
          <ul aria-label='추가한 영상' className='flex max-h-[232px] shrink-0 flex-col gap-3 overflow-y-auto'>
            {videos.map(({url, video}) => (
              <li key={video.youtubeVideoId} className='flex items-center gap-3.5'>
                <img src={video.thumbnailUrl} alt='' className='aspect-video w-24 shrink-0 rounded-lg object-cover' />
                <div className='min-w-0 flex-1'>
                  <p className='truncate text-body2-sb leading-snug text-gray-50'>{video.title}</p>
                  <p className='text-body3-m-150 text-gray-400'>
                    {video.channel} ∙ {formatDuration(video.durationSeconds)}
                  </p>
                </div>
                <Button
                  variant='secondary'
                  aria-label={`${video.title} 빼기`}
                  disabled={checkVideo.isPending || createPlaylist.isPending}
                  onClick={() => setVideos(videos.filter(added => added.url !== url))}
                >
                  빼기
                </Button>
              </li>
            ))}
          </ul>
        )}
        {formMessage && (
          <p role='alert' className='text-body3-m-150 text-pink-400'>
            {formMessage}
          </p>
        )}
        <div className='flex justify-end gap-2'>
          <Button variant='secondary' onClick={onClose} disabled={createPlaylist.isPending}>
            취소
          </Button>
          <Button type='submit' disabled={createPlaylist.isPending || checkVideo.isPending}>
            만들기
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
