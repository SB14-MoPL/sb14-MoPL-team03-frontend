import type {ChatMessage, ContentType} from '@/apis/types';
import {db, saveDb} from './db';
import {inAllTabs} from './realtime/tabs';
import {sendToSubscribers} from './realtime/stompServer';

/** 모든 탭의 이력에 남기고, 그 유형을 보고 있는 화면에 보낸다. */
export const addPublicChat = inAllTabs('public-chat', ({type, message}: {type: ContentType; message: ChatMessage}) => {
  db.publicChats[type].push(message);
  saveDb();
  sendToSubscribers(`/sub/public-chats/${type}`, message);
});
