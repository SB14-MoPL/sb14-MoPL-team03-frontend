import type {NotificationDto} from '@/apis/types';
import {db, saveDb} from './db';
import {sendServerEvent} from './realtime/eventStream';
import {inAllTabs} from './realtime/tabs';

type Notice = Pick<NotificationDto, 'kind' | 'title' | 'content'> & {userId: string; conversationId?: string};

/** 이 탭에서 회원에게 알림을 남기고 SSE로 보낸다. 같은 대화의 안 읽은 알림이 있으면 내용과 시각만 바꾼다. */
export function notifyInTab({userId, conversationId, ...notice}: Notice) {
  const now = new Date().toISOString();
  let notification = db.notifications.find(
    ({receiverId, isRead, ...item}) =>
      conversationId && item.conversationId === conversationId && receiverId === userId && !isRead,
  );
  if (notification) {
    Object.assign(notification, {...notice, eventId: crypto.randomUUID(), updatedAt: now});
  } else {
    notification = {
      id: crypto.randomUUID(),
      receiverId: userId,
      eventId: crypto.randomUUID(),
      ...notice,
      conversationId: conversationId ?? null,
      createdAt: now,
      updatedAt: now,
      readAt: null,
      isRead: false,
      level: 'INFO',
    };
    db.notifications.push(notification);
  }
  saveDb();
  sendServerEvent({userId, event: 'notifications', data: notification, id: notification.eventId});
}

/** 모든 탭에서 회원에게 알림을 보낸다. */
export const notify = inAllTabs('notify', notifyInTab);

/** 회원의 팔로워 모두에게 알림을 보낸다. */
export function notifyFollowers(userId: string, notice: Omit<Notice, 'userId'>) {
  for (const {followerId, followeeId} of db.follows) if (followeeId === userId) notify({...notice, userId: followerId});
}
