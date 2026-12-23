import {expect, test} from 'vitest';
import type {ChatMessage} from '@/apis/types';
import {mergeMessages} from './messages';

const message = (number: number): ChatMessage => ({
  id: String(number),
  sender: {userId: 'minji', name: '민지', profileImageUrl: null},
  content: `${number}번째`,
  createdAt: new Date(number * 1000).toISOString(),
});
const range = (start: number, end: number) => Array.from({length: end - start}, (_, i) => message(start + i));

test('ID가 같은 메시지를 거르고 오래된 순서로 최근 1,000개만 남긴다', () => {
  const merged = mergeMessages(range(5, 1000), [message(2), ...range(995, 1010)]);
  expect(merged.map(({id}) => Number(id))).toEqual(range(10, 1010).map(({id}) => Number(id)));
});
