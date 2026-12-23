import type {ContentType} from '@/apis/types';
import {addPublicChat} from '../../publicChats';
import {toChatMessage} from '../../rooms';
import {onPublish, onSubscribe} from '../channel';

export const publicChatChannels = [
  onSubscribe('/sub/public-chats/:type', () => true),
  onPublish<{content: string}>('/pub/public-chats/:type', ({connection, params, body}) =>
    addPublicChat({type: params.type as ContentType, message: toChatMessage(connection.user, body.content)}),
  ),
];
