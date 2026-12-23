import {createSeed} from './seed';

// 새로고침해도 로그인과 작성한 리뷰가 남도록 탭이 열려 있는 동안 sessionStorage에 둔다.
const STORAGE_KEY = 'mopl-mock-db';

function load(): ReturnType<typeof createSeed> {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  // 예전에 저장한 값에 없는 종류의 데이터는 처음 값으로 채운다.
  return {...createSeed(), ...(saved && JSON.parse(saved))};
}

export const db = load();

export function saveDb() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // 큰 프로필 사진을 올리면 저장 한도를 넘을 수 있다. 화면은 그대로 쓰고 새로고침하면 사라진다.
    console.warn('Mock 데이터를 저장하지 못했습니다. 새로고침하면 최근 변경이 사라집니다.');
  }
}

/** 테스트마다 처음 데이터로 되돌린다. */
export function resetDb() {
  sessionStorage.removeItem(STORAGE_KEY);
  Object.assign(db, createSeed());
}
