import type {ChatMessage} from '@/apis/types';

const MAX_MESSAGES = 1000;

/** 이력과 실시간으로 받은 메시지를 ID로 겹치지 않게 합쳐 오래된 순서로 돌려준다. */
export function mergeMessages(history: ChatMessage[], received: ChatMessage[]) {
  const messages = new Map([...history, ...received].map(message => [message.id, message]));
  return [...messages.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).slice(-MAX_MESSAGES);
}

/** 오늘이면 시각만, 그전이면 날짜도 보여준다. */
export function formatChatTime(createdAt: string) {
  const date = new Date(createdAt);
  const time = date.toLocaleTimeString('ko-KR', {hour: 'numeric', minute: '2-digit'});
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${time}`;
}
