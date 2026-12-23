import type {ChatMessage, ContentType, UserDto} from '@/apis/types';
import {createPlaylists} from './playlistSeed';

// Mock 데이터의 처음 값. 와이어프레임의 예시와 같은 작품과 회원을 쓴다.

export type MockUser = UserDto & {password: string};
export interface MockContent {
  id: string;
  type: ContentType;
  title: string;
  description: string;
  tags: string[];
  thumbnailUrl: string;
  watcherCount: number;
  createdAt: string;
}
export interface MockReview {
  id: string;
  contentId: string;
  authorId: string;
  rating: number;
  text: string;
  createdAt: string;
  updatedAt: string;
}

export interface MockFollow {
  id: string;
  followerId: string;
  followeeId: string;
}

/** 실행할 때마다 같은 ID가 나오도록 번호로 UUID를 만든다. */
export const seedId = (kind: number, index: number) =>
  `0000000${kind}-0000-4000-8000-${String(index).padStart(12, '0')}`;
export const hoursAgo = (hours: number) => new Date(Date.UTC(2026, 11, 23) - hours * 3_600_000).toISOString();

const USERS = [
  ['지수', 'jisu@example.com'],
  ['민지', 'minji@example.com'],
  ['서연', 'seoyeon@example.com'],
  ['현우', 'hyunwoo@example.com'],
  ['도윤', 'doyun@example.com'],
  ['하린', 'harin@example.com'],
  ['준호', 'junho@example.com'],
  ['유나', 'yuna@example.com'],
  ['시우', 'siwoo@example.com'],
  ['은채', 'eunchae@example.com'],
  ['운영자', 'admin@example.com'],
] as const;

const CONTENTS: [ContentType, string, string, string[]][] = [
  ['movie', '밤의 등대', '폐쇄를 앞둔 등대에 남은 두 사람의 이야기', ['드라마', '바다']],
  ['tvSeries', '골목 탐정단', '시장 골목의 사건을 푸는 이웃들', ['추리', '코미디']],
  ['sport', '한강 FC 대 남산 유나이티드', '시즌 개막 경기', ['축구']],
  ['movie', '여름의 끝', '바닷가 마을에서 보낸 마지막 방학', ['성장']],
  ['tvSeries', '새벽 주방', '야간 식당을 지키는 사람들', ['일상', '음식']],
  ['sport', '겨울 마라톤', '눈 내린 도심을 달리는 42킬로미터', ['육상']],
  ['movie', '파도 아래', '잠수부가 찾은 오래된 편지', ['미스터리']],
  ['movie', '느린 기차', '시골 기차에서 보낸 하루', ['여행']],
  ['movie', '종이 우산', '비 오는 날 시작된 우정', ['성장']],
  ['movie', '두 번째 봄', '다시 만난 옛 친구들', ['드라마']],
  ['movie', '달빛 서점', '밤에만 여는 서점 이야기', ['판타지']],
  ['movie', '마지막 상영', '문을 닫는 극장의 하루', ['드라마']],
  ['movie', '푸른 언덕', '언덕 위 목장의 사계절', ['가족']],
  ['movie', '비밀의 정원사', '정원에 숨은 수수께끼', ['미스터리']],
  ['movie', '눈길', '눈 덮인 마을로 가는 길', ['모험']],
  ['movie', '오래된 노래', '잊힌 가수를 찾아서', ['음악']],
  ['tvSeries', '옥탑방 이웃', '한 건물에 사는 다섯 사람', ['일상']],
  ['tvSeries', '기록실', '사건 기록을 다시 여는 팀', ['추리']],
  ['tvSeries', '주말 농부', '도시 사람의 농사 도전', ['예능']],
  ['tvSeries', '골목 음악회', '동네를 찾아가는 공연', ['음악']],
  ['tvSeries', '수요일의 의사', '작은 병원의 일주일', ['의학']],
  ['tvSeries', '우리 동네 역사', '거리 이름에 담긴 이야기', ['교양']],
  ['tvSeries', '별 보는 밤', '천문대 사람들의 이야기', ['드라마']],
  ['tvSeries', '야간 순찰', '밤을 지키는 사람들', ['범죄']],
  ['tvSeries', '한 그릇', '전국의 국물 요리', ['음식']],
  ['tvSeries', '교실 뒤편', '졸업을 앞둔 반의 기록', ['성장']],
  ['sport', '봄 야구 결승', '마지막 경기까지 간 승부', ['야구']],
  ['sport', '실내 배구 준결승', '다섯 세트의 접전', ['배구']],
  ['sport', '해변 달리기', '바닷길 10킬로미터', ['육상']],
  ['sport', '도심 자전거 대회', '강변을 도는 경주', ['자전거']],
  ['sport', '주말 농구 리그', '동네 팀들의 경기', ['농구']],
  ['sport', '겨울 빙상 대회', '빙판 위의 기록 도전', ['빙상']],
  ['sport', '청소년 탁구 대회', '빠른 공과 긴 랠리', ['탁구']],
  ['sport', '산악 달리기', '능선을 넘는 코스', ['육상']],
  ['sport', '수영 계주', '네 명이 잇는 400미터', ['수영']],
  ['sport', '여자 축구 개막전', '새 시즌의 첫 경기', ['축구']],
];

// [작품 번호, 작성자 번호, 평점, 본문]
const REVIEWS: [number, number, number, string][] = [
  [0, 1, 5, '잔잔한데 끝까지 눈을 뗄 수 없었습니다.'],
  [0, 2, 4, '음악이 오래 남습니다.'],
  [0, 3, 5, '두 배우의 호흡이 좋습니다.'],
  [0, 4, 4, '초반이 조금 느립니다.'],
  [0, 5, 3, '기대보다는 평범했습니다.'],
  [0, 6, 5, '바다 장면이 아름답습니다.'],
  [0, 7, 4, '다시 보고 싶은 영화입니다.'],
  [0, 8, 5, '마지막 장면이 인상 깊습니다.'],
  [0, 9, 2, '제 취향은 아니었습니다.'],
  [1, 0, 4, '이웃들 대화가 재미있습니다.'],
  [2, 3, 5, '후반전이 볼만합니다.'],
  [3, 4, 3, '풍경이 좋습니다.'],
];

// [팔로우한 회원 번호, 팔로우를 받은 회원 번호]
const FOLLOWS: [number, number][] = [
  [1, 0],
  [2, 0],
  [0, 1],
  [3, 1],
];

/** 외부 이미지 없이 쓰는 포스터. 와이어프레임처럼 색과 제목만 그린다. */
function posterUrl(title: string, hue: number) {
  const words = title.split(' ');
  const lines = words.map((word, i) => `<tspan x="26" y="${360 - (words.length - 1 - i) * 36}">${word}</tspan>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 390"><defs><linearGradient id="g" x2=".4" y2="1"><stop stop-color="hsl(${hue} 34% 40%)"/><stop offset=".75" stop-color="hsl(${hue} 38% 13%)"/></linearGradient></defs><rect width="260" height="390" fill="url(#g)"/><text fill="#ffffffd9" font-family="sans-serif" font-size="28" font-weight="700">${lines.join('')}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** 공개 채팅의 지난 대화. [쓴 회원, 내용, 몇 시간 전] */
const PUBLIC_CHATS: Record<ContentType, [number, string, number][]> = {
  movie: [
    [4, '주말에 볼 만한 영화 추천해 주세요.', 30],
    [2, '밤의 등대 보신 분 있나요?', 1.2],
    [3, '어제 봤어요. 음악이 좋았습니다.', 1.1],
    [2, '지금 방 열어 뒀어요. 들어오세요.', 1],
  ],
  tvSeries: [[4, '골목 탐정단 2화 언제 나오나요?', 3]],
  sport: [],
};

export function createSeed() {
  const users: MockUser[] = USERS.map(([name, email], i) => ({
    id: seedId(1, i + 1),
    createdAt: hoursAgo(1000 - i),
    email,
    name,
    profileImageUrl: null,
    role: email.startsWith('admin') ? 'ADMIN' : 'USER',
    locked: false,
    password: 'password123',
  }));
  const contents: MockContent[] = CONTENTS.map(([type, title, description, tags], i) => ({
    id: seedId(2, i + 1),
    type,
    title,
    description,
    tags,
    thumbnailUrl: posterUrl(title, (215 + i * 47) % 360),
    watcherCount: i === 0 ? 2 : i === 4 ? 1 : 0,
    createdAt: hoursAgo(i),
  }));
  const reviews: MockReview[] = REVIEWS.map(([content, author, rating, text], i) => ({
    id: seedId(3, i + 1),
    contentId: contents[content]!.id,
    authorId: users[author]!.id,
    rating,
    text,
    createdAt: hoursAgo(i + 1),
    updatedAt: hoursAgo(i + 1),
  }));
  const follows: MockFollow[] = FOLLOWS.map(([follower, followee], i) => ({
    id: seedId(4, i + 1),
    followerId: users[follower]!.id,
    followeeId: users[followee]!.id,
  }));
  const playlists = createPlaylists(users, contents);
  const toMessages = (type: ContentType) =>
    PUBLIC_CHATS[type].map(([sender, content, hours], i): ChatMessage => {
      const {id, name, profileImageUrl} = users[sender]!;
      const user = {userId: id, name, profileImageUrl};
      return {id: seedId(9, (type === 'movie' ? 0 : 100) + i + 1), sender: user, content, createdAt: hoursAgo(hours)};
    });
  const publicChats = {movie: toMessages('movie'), tvSeries: toMessages('tvSeries'), sport: toMessages('sport')};
  return {
    users,
    contents,
    reviews,
    follows,
    playlists,
    publicChats,
    session: null as {userId: string; accessToken: string} | null,
  };
}
