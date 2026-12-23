import {createVideo} from './playlistSeed';
import {fail} from './respond';

/** 링크로 확인할 수 있는 영상. 여기에 없는 영상 ID는 임의의 제목으로 돌려준다. */
const KNOWN_VIDEOS = [
  createVideo('dQ1mopl0001', '등대 메이킹 필름', '무비채널', 201),
  createVideo('dQ1mopl0002', '배우 인터뷰 전체 영상', '씨네노트', 433),
];
/** 비공개이거나 외부 재생이 막힌 영상 */
const BLOCKED_VIDEO_ID = 'dQ1moplLOCK';

function parseVideoId(link: string) {
  if (!URL.canParse(link)) return undefined;
  const {hostname, pathname, searchParams} = new URL(link);
  const host = hostname.replace(/^(www|m|music)\./, '');
  const paths = pathname.split('/');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = paths[1];
  else if (host === 'youtube.com') {
    id = ['shorts', 'embed', 'live'].includes(paths[1]!) ? paths[2] : searchParams.get('v');
  }
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

/** 유튜브 링크를 확인해 영상이나 오류 응답을 돌려준다. */
export function checkLink(link: string) {
  const id = parseVideoId(link);
  if (!id) return {error: fail(400, 'MoplException', '유튜브 링크가 아닙니다. 주소를 확인해 주세요.')};
  if (id === BLOCKED_VIDEO_ID) {
    const message = '재생할 수 없는 영상입니다. 비공개이거나 외부 재생이 막혀 있습니다.';
    return {error: fail(422, 'MoplException', message)};
  }
  const known = KNOWN_VIDEOS.find(video => video.youtubeVideoId === id);
  return {video: known ?? createVideo(id, `유튜브 영상 (${id})`, '채널 이름', 240)};
}
