import {expect, test} from 'vitest';
import {paginate} from './respond';

const items = [
  {id: 'a', rate: 5},
  {id: 'b', rate: 4.5},
  {id: 'c', rate: 4.5},
  {id: 'd', rate: 4.5},
  {id: 'e', rate: 10},
];

function load(
  list: typeof items,
  sortDirection: string,
  after?: {nextCursor: string | null; nextIdAfter: string | null},
) {
  const url = new URL('http://localhost/api/items?limit=2&sortBy=rate');
  url.searchParams.set('sortDirection', sortDirection);
  if (after) {
    url.searchParams.set('cursor', after.nextCursor!);
    url.searchParams.set('idAfter', after.nextIdAfter!);
  }
  return paginate(list, url, item => item.rate);
}
const ids = (page: {data: {id: string}[]}) => page.data.map(({id}) => id).join('');

test.each([
  ['DESCENDING', ['ea', 'dc', 'b']],
  ['ASCENDING', ['bc', 'da', 'e']],
])('정렬값이 같은 항목도 빠지거나 겹치지 않는다 (%s)', (direction, expected) => {
  const first = load(items, direction);
  const second = load(items, direction, first);
  const third = load(items, direction, second);

  expect([first, second, third].map(ids)).toEqual(expected);
  expect(third).toMatchObject({hasNext: false, nextCursor: null, nextIdAfter: null});
});

test('기준 항목이 지워져도 그다음 항목부터 이어진다', () => {
  const first = load(items, 'DESCENDING');
  const second = load(items, 'DESCENDING', first);
  const withoutLast = items.filter(({id}) => id !== second.nextIdAfter);

  expect(ids(load(withoutLast, 'DESCENDING', second))).toBe('b');
});
