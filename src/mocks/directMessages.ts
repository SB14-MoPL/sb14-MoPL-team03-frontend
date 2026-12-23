import {toMessageDto} from './convert';
import {db, saveDb} from './db';
import {notifyInTab} from './notify';
import {sendServerEvent} from './realtime/eventStream';
import {isSubscribed, sendToSubscribers} from './realtime/stompServer';
import {inAllTabs} from './realtime/tabs';
import type {MockConversation, MockMessage, MockUser} from './seed';

interface Delivery {
  conversation: MockConversation;
  message: MockMessage;
  users: MockUser[];
}

/** 열어 둔 대화면 WebSocket으로만, 아니면 SSE와 알림으로 보낸다. */
const deliver = inAllTabs('direct-message', ({conversation, message, users}: Delivery) => {
  // 다른 탭에서 만든 대화와 회원은 이 탭의 데이터에 없으므로 더한다.
  for (const user of users) if (!db.users.some(({id}) => id === user.id)) db.users.push(user);
  if (!db.conversations.some(({id}) => id === conversation.id)) db.conversations.push(conversation);
  db.messages.push(message);
  saveDb();

  const dto = toMessageDto(message);
  const destination = `/sub/conversations/${conversation.id}/direct-messages`;
  sendToSubscribers(destination, dto);
  const {userId} = dto.receiver;
  if (isSubscribed(userId, destination)) return;
  sendServerEvent({userId, event: 'direct-messages', data: dto, id: dto.id});
  notifyInTab({
    userId,
    kind: 'DM',
    title: '새 메시지',
    content: `${dto.sender.name}: ${dto.content}`,
    conversationId: conversation.id,
  });
});

export function sendDirectMessage(conversation: MockConversation, senderId: string, content: string) {
  const message: MockMessage = {
    id: crypto.randomUUID(),
    conversationId: conversation.id,
    senderId,
    content,
    createdAt: new Date().toISOString(),
  };
  deliver({conversation, message, users: db.users.filter(({id}) => conversation.userIds.includes(id))});
}

export const isValidContent = (content: unknown) =>
  typeof content === 'string' && !!content.trim() && content.length <= 500;
