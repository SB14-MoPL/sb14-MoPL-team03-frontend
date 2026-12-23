import type {VideoDto} from '@/apis/types';
import {hoursAgo, type MockContent, type MockUser, seedId} from './seed';

export interface MockPlaylist {
  id: string;
  contentId: string;
  ownerId: string;
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  /** 추가한 순서대로 둔다. */
  items: {id: string; position: number; video: VideoDto}[];
  /** 회원 ID별 반응 */
  reactions: Record<string, 'LIKE' | 'DISLIKE'>;
  subscriberIds: string[];
}

export interface MockComment {
  id: string;
  playlistId: string;
  authorId: string;
  text: string;
  createdAt: string;
  updatedAt: string;
}

/** 외부 이미지 없이 쓰는 영상 미리보기. 와이어프레임처럼 재생 모양만 그린다. */
const THUMBNAIL_URL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#26262d"/><path d="M142 62v56l44-28z" fill="#828291"/></svg>',
)}`;

export const createVideo = (
  youtubeVideoId: string,
  title: string,
  channel: string,
  durationSeconds: number,
): VideoDto => ({youtubeVideoId, title, channel, durationSeconds, thumbnailUrl: THUMBNAIL_URL});

interface PlaylistSeed {
  /** 작품 번호 */
  content: number;
  /** 회원 번호. 아래 likes, dislikes, subscribers도 같다. */
  owner: number;
  title: string;
  description: string;
  videos: VideoDto[];
  likes?: number[];
  dislikes?: number[];
  subscribers?: number[];
}

const PLAYLISTS: PlaylistSeed[] = [
  {
    content: 0,
    owner: 1,
    title: '등대 예고편 모음',
    description: '처음 보는 사람을 위한 순서로 모았습니다.',
    videos: [
      // 앞의 세 영상은 미리보기를 확인할 수 있게 공개된 영상(Blender 재단)의 ID를 쓴다.
      createVideo('aqz-KE-bpKQ', '공식 예고편', '무비채널', 142),
      createVideo('eRsGyueVLvQ', '감독 인터뷰', '무비채널', 318),
      createVideo('R6MlUcmOul8', '촬영 현장', '씨네노트', 256),
      createVideo('mopl0000011', '등대 세트 제작기', '씨네노트', 412),
      createVideo('mopl0000012', '주연 배우 대담', '무비채널', 530),
      createVideo('mopl0000013', '삭제 장면', '무비채널', 97),
      createVideo('mopl0000014', '관객 인터뷰', '영화읽기', 164),
    ],
    likes: [0, 2, 3],
    subscribers: [0, 3],
  },
  {
    content: 0,
    owner: 2,
    title: 'OST와 해석',
    description: '본편을 본 뒤에 보면 좋은 영상입니다.',
    videos: [
      createVideo('mopl0000004', '메인 테마', '사운드룸', 221),
      createVideo('mopl0000005', '결말 해석', '영화읽기', 604),
    ],
    likes: [1],
    dislikes: [4],
  },
  {
    content: 1,
    owner: 0,
    title: '1화 하이라이트',
    description: '2화 전에 다시 볼 장면만 골랐습니다.',
    videos: [createVideo('mopl0000006', '1화 요약', '드라마픽', 188)],
    likes: [1, 2],
    subscribers: [1],
  },
  // [작품 번호, 작성자 번호, 제목]
  ...(
    [
      [0, 3, '처음 보는 사람용'],
      [0, 4, '배경 음악만'],
      [0, 5, '촬영지 여행'],
      [0, 6, '감독 전작 비교'],
      [0, 7, '짧은 리뷰 모음'],
      [0, 8, '명대사 다시 보기'],
      [0, 9, '결말 이야기'],
      [0, 5, '등대의 역사'],
      [0, 6, '배우 다른 작품'],
      [1, 1, '범인 추리 모음'],
      [1, 1, '시장 골목 촬영기'],
      [2, 6, '시즌 전망'],
      [2, 1, '지난 시즌 골 모음'],
      [3, 1, '여름 분위기 영상'],
      [4, 1, '야식 만들기'],
      [5, 1, '마라톤 준비 운동'],
    ] as const
  ).map(([content, owner, title], i) => ({
    content,
    owner,
    title,
    description: '함께 보기 좋은 영상을 모았습니다.',
    videos: Array.from({length: (i % 4) + 2}, (_, n) =>
      createVideo(`ex${String(i * 10 + n).padStart(9, '0')}`, `${title} ${n + 1}편`, '예시 채널', 120 + n * 45),
    ),
    likes: [2, 3, 4].slice(0, (i % 3) + (i < 3 ? 1 : 0)),
  })),
];

export function createPlaylists(users: MockUser[], contents: MockContent[]): MockPlaylist[] {
  const userId = (index: number) => users[index]!.id;
  return PLAYLISTS.map(
    ({content, owner, title, description, videos, likes = [], dislikes = [], subscribers = []}, i) => ({
      id: seedId(4, i + 1),
      contentId: contents[content]!.id,
      ownerId: userId(owner),
      title,
      description,
      createdAt: hoursAgo(i + 1),
      updatedAt: hoursAgo(i + 1),
      items: videos.map((video, n) => ({id: seedId(5, i * 100 + n + 1), position: n + 1, video})),
      reactions: Object.fromEntries([
        ...likes.map(index => [userId(index), 'LIKE']),
        ...dislikes.map(index => [userId(index), 'DISLIKE']),
      ]),
      subscriberIds: subscribers.map(userId),
    }),
  );
}

// 첫 플레이리스트의 댓글. 오래된 것부터 적는다.
const COMMENTS = [
  '첫 영상부터 차례로 보기 좋네요.',
  '감독 인터뷰를 먼저 봐도 괜찮았어요.',
  '촬영 현장 영상은 처음 봤습니다.',
  '음악 이야기도 있으면 좋겠어요.',
  '등대가 실제 세트라니 놀랐습니다.',
  '친구에게 공유했어요.',
  '본편 보기 전에 보길 잘했습니다.',
  '삭제 장면이 특히 좋았어요.',
  '관객 인터뷰에 공감했습니다.',
  '순서대로 보니 이해가 잘 됩니다.',
  '주연 배우 대담이 길지만 재미있어요.',
  '다음 영상도 기다릴게요.',
];

export function createComments(users: MockUser[], playlists: MockPlaylist[]): MockComment[] {
  return COMMENTS.map((text, i) => {
    const createdAt = hoursAgo((COMMENTS.length - i) * 5);
    // 마지막 두 댓글은 민지와 지수가 썼다.
    const author = i === COMMENTS.length - 1 ? 0 : i === COMMENTS.length - 2 ? 1 : (i % 8) + 2;
    return {
      id: seedId(6, i + 1),
      playlistId: playlists[0]!.id,
      authorId: users[author]!.id,
      text,
      createdAt,
      updatedAt: createdAt,
    };
  });
}
