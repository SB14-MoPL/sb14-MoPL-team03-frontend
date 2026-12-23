import {delay, http} from 'msw';
import {eventStreamHandlers} from '../realtime/eventStream';
import {stompHandlers} from '../realtime/stompServer';
import {fail, forbidden} from '../respond';
import {authHandlers} from './auth';
import {commentHandlers} from './comments';
import {contentHandlers} from './contents';
import {conversationHandlers} from './conversations';
import {followHandlers} from './follows';
import {notificationHandlers} from './notifications';
import {playlistHandlers} from './playlists';
import {profileHandlers} from './profiles';
import {publicChatHandlers} from './publicChats';
import {reviewHandlers} from './reviews';
import {roomHandlers} from './rooms';
import {userHandlers} from './users';

export const handlers = [
  // 모든 요청에 먼저 적용한다. 아무것도 돌려주지 않으면 아래 핸들러로 넘어간다.
  http.all('/api/*', async ({request, cookies}) => {
    await delay();
    const token = request.headers.get('X-XSRF-TOKEN');
    if (request.method !== 'GET' && (!token || token !== cookies['XSRF-TOKEN'])) return forbidden();
  }),

  ...authHandlers,
  ...userHandlers,
  ...profileHandlers,
  ...followHandlers,
  ...contentHandlers,
  ...reviewHandlers,
  ...playlistHandlers,
  ...commentHandlers,
  ...notificationHandlers,
  ...conversationHandlers,
  ...roomHandlers,
  ...publicChatHandlers,
  ...eventStreamHandlers,
  ...stompHandlers,

  // 위에 없는 API가 백엔드로 새지 않게 막는다. 항상 마지막에 둔다.
  http.all('/api/*', ({request}) =>
    fail(501, 'MockNotFound', `Mock에 없는 API입니다: ${request.method} ${new URL(request.url).pathname}`),
  ),
];
