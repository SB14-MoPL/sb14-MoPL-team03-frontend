import {createSeed} from './seed';

// 새로고침해도 로그인과 작성한 리뷰가 남도록 탭이 열려 있는 동안 sessionStorage에 둔다.
const STORAGE_KEY = 'mopl-mock-db';

function load(): ReturnType<typeof createSeed> {
  const saved = sessionStorage.getItem(STORAGE_KEY);
  // 저장한 뒤에 새로 생긴 데이터는 처음 값으로 채운다.
  return saved ? {...createSeed(), ...JSON.parse(saved)} : createSeed();
}

export const db = load();

export function saveDb() {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

/** 테스트마다 처음 데이터로 되돌린다. */
export function resetDb() {
  sessionStorage.removeItem(STORAGE_KEY);
  Object.assign(db, createSeed());
}
