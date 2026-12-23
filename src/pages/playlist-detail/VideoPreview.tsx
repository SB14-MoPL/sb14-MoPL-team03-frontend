import {useEffect, useRef, useState} from 'react';
import type {VideoDto} from '@/apis/types';
import {loadYouTubeApi, type YouTubePlayer} from '@/components/youtubeApi';
import Button from '@/components/ui/Button';

interface VideoPreviewProps {
  video: VideoDto;
  onClose: () => void;
}

/** 오른쪽 아래에 뜨는 작은 플레이어. 영상이 바뀌면 key로 새로 만든다. */
export default function VideoPreview({video, onClose}: VideoPreviewProps) {
  const {youtubeVideoId, title} = video;
  const boxRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const box = boxRef.current!;
    let player: YouTubePlayer | undefined;
    let isClosed = false;
    loadYouTubeApi()
      .then(({Player}) => {
        if (isClosed) return;
        // 플레이어가 넘긴 요소를 iframe으로 바꾸므로 React가 모르는 요소를 따로 만들어 넘긴다.
        const target = document.createElement('div');
        box.append(target);
        player = new Player(target, {
          videoId: youtubeVideoId,
          width: '100%',
          height: '100%',
          playerVars: {autoplay: 1, playsinline: 1, rel: 0},
          events: {onError: () => setError('재생할 수 없는 영상입니다. 삭제됐거나 외부 재생이 막혀 있습니다.')},
        });
      })
      .catch(() => !isClosed && setError('플레이어를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    return () => {
      isClosed = true;
      player?.destroy();
      box.replaceChildren();
    };
  }, [youtubeVideoId]);

  return (
    <section
      data-video-preview
      aria-label={`${title} 미리보기`}
      className='fixed right-5 bottom-24 w-[min(480px,calc(100%-40px))] overflow-hidden rounded-[14px] border border-gray-700 bg-gray-900 shadow-2xl shadow-black md:right-6 md:bottom-6'
    >
      <div className='flex items-center gap-2.5 py-2 pr-2.5 pl-4'>
        <p className='min-w-0 flex-1 truncate text-body3-b leading-snug'>{title}</p>
        <Button variant='secondary' aria-label='미리보기 닫기' onClick={onClose}>
          닫기
        </Button>
      </div>
      <div className='relative aspect-video bg-gray-950'>
        <div ref={boxRef} className='size-full' />
        {error && (
          <p
            role='alert'
            className='absolute inset-0 grid place-items-center bg-gray-950 px-6 text-center text-body3-m-150 text-gray-300'
          >
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
