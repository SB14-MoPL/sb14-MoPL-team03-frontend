import {http, HttpResponse} from 'msw';
import type {CursorResponseNotificationDto, NotificationReadRequest} from '@/apis/types';
import {db, saveDb} from '../db';
import {findRequester, paginate, unauthorized} from '../respond';

const findMine = (userId: string) => db.notifications.filter(({receiverId}) => receiverId === userId);
const countUnread = (userId: string) => findMine(userId).filter(({isRead}) => !isRead).length;

export const notificationHandlers = [
  http.get('/api/notifications', ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const mine = findMine(requester.id);
    return HttpResponse.json<CursorResponseNotificationDto>({
      ...paginate(mine, new URL(request.url), ({updatedAt}) => updatedAt),
      unreadCount: countUnread(requester.id),
      readThrough: mine.map(({updatedAt}) => updatedAt).reduce((latest, at) => (at > latest ? at : latest), ''),
    });
  }),

  http.post('/api/notifications/read-all', async ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {readThrough} = (await request.json()) as NotificationReadRequest;
    const readAt = new Date().toISOString();
    for (const notification of findMine(requester.id)) {
      if (!notification.isRead && notification.updatedAt <= readThrough) {
        Object.assign(notification, {isRead: true, readAt});
      }
    }
    saveDb();
    return HttpResponse.json({count: countUnread(requester.id)});
  }),
];
