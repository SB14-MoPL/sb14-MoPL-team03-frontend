import {http, HttpResponse} from 'msw';
import type {ContentType} from '@/apis/types';
import {db} from '../db';
import {findRequester, unauthorized} from '../respond';

export const publicChatHandlers = [
  http.get('/api/public-chats', ({request}) => {
    if (!findRequester(request)) return unauthorized();
    const type = new URL(request.url).searchParams.get('type') as ContentType;
    return HttpResponse.json(db.publicChats[type]);
  }),
];
