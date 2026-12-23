import {http, HttpResponse} from 'msw';
import type {
  Admission,
  CursorResponseRoom,
  RoomCreateRequest,
  RoomEnterRequest,
  RoomQueueAddRequest,
  RoomQueueLoadRequest,
} from '@/apis/types';
import {db} from '../db';
import {notifyFollowers} from '../notify';
import {isConnected} from '../realtime/stompServer';
import {fail, findRequester, forbidden, notFound, paginate, unauthorized} from '../respond';
import {
  addMember,
  changeQueue,
  closeRoom,
  holdConnection,
  removeMember,
  returnHost,
  sweepRooms,
  toQueueItem,
} from '../roomActions';
import {
  createMember,
  createRoom,
  findOpenRooms,
  findWatching,
  loadRooms,
  type MockMember,
  type MockRoom,
  saveRooms,
  toRoomDto,
  toRoomState,
} from '../rooms';
import type {MockUser} from '../seed';
import {checkLink} from '../videos';

const invalid = () => fail(400, 'MethodArgumentNotValidException', '올바른 입력이 아닙니다.');
const alreadyWatching = () => fail(409, 'MoplException', '이미 시청룸에 참여 중입니다.');
const closed = () => fail(410, 'MoplException', '종료된 시청룸입니다.');

const toAdmission = (room: MockRoom, {membershipId}: MockMember, resumed = false): Admission => ({
  membershipId,
  resumed,
  snapshot: toRoomState(room),
});

interface MemberRequest {
  requester: MockUser;
  room: MockRoom;
  member: MockMember;
}

/** 방의 참여자만 쓰는 API. X-Membership-Id가 지금 참여와 같아야 한다. */
function asMember(
  request: Request,
  roomId: unknown,
  respond: (memberRequest: MemberRequest) => Response | Promise<Response>,
  notMember = forbidden,
) {
  const requester = findRequester(request);
  if (!requester) return unauthorized();
  const room = loadRooms().find(candidate => candidate.room.id === roomId);
  if (!room) return notFound();
  if (room.isClosed) return closed();
  const membershipId = request.headers.get('X-Membership-Id');
  const member = room.members.find(
    candidate => candidate.user.userId === requester.id && candidate.membershipId === membershipId,
  );
  return member ? respond({requester, room, member}) : notMember();
}

/** 방장이 영상 목록을 바꾸는 API. 바꾼 방의 상태를 돌려준다. */
const asHost = (
  request: Request,
  roomId: unknown,
  expectedVersion: number,
  change: (memberRequest: MemberRequest) => MockRoom | Response,
) =>
  asMember(request, roomId, memberRequest => {
    if (memberRequest.member.role !== 'HOST') return forbidden();
    if (memberRequest.room.version !== expectedVersion) {
      return fail(409, 'MoplException', '그사이 방 상태가 바뀌었습니다. 다시 시도해 주세요.');
    }
    const result = change(memberRequest);
    return result instanceof Response ? result : HttpResponse.json(toRoomState(result));
  });

export const roomHandlers = [
  http.get('/api/rooms', async ({request}) => {
    if (!findRequester(request)) return unauthorized();
    await sweepRooms();
    const url = new URL(request.url);
    const contentId = url.searchParams.get('contentId');
    const type = url.searchParams.get('typeEqual');
    if (!contentId && !type) return invalid();
    const rooms = findOpenRooms()
      .filter(({room, contentType}) => (!contentId || room.contentId === contentId) && (!type || contentType === type))
      .map(toRoomDto);
    return HttpResponse.json<CursorResponseRoom>(paginate(rooms, url, room => room.createdAt));
  }),

  http.post('/api/rooms', async ({request}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {contentId, title, connectionId} = (await request.json()) as RoomCreateRequest;
    if (title !== undefined && (!title.trim() || title.length > 100)) return invalid();
    if (!isConnected(connectionId)) return invalid();
    const content = db.contents.find(({id}) => id === contentId);
    if (!content) return notFound();
    await sweepRooms();
    await holdConnection(connectionId);
    if (findWatching(requester.id)) return alreadyWatching();
    const host = createMember(requester, 'HOST', connectionId);
    const room = createRoom(content, title ?? null, host);
    saveRooms([...loadRooms(), room]);
    notifyFollowers(requester.id, {
      kind: 'ROOM',
      title: '시청룸 개설',
      content: `${requester.name}님이 "${toRoomDto(room).displayTitle}"를 열었습니다.`,
    });
    return HttpResponse.json(toAdmission(room, host), {status: 201});
  }),

  http.post('/api/rooms/:roomId/members', async ({request, params}) => {
    const requester = findRequester(request);
    if (!requester) return unauthorized();
    const {connectionId} = (await request.json()) as RoomEnterRequest;
    if (!isConnected(connectionId)) return invalid();
    await sweepRooms();
    await holdConnection(connectionId);
    const room = loadRooms().find(candidate => candidate.room.id === params.roomId);
    if (!room) return notFound();
    if (room.isClosed) return closed();
    const watching = findWatching(requester.id);
    if (watching?.member.state === 'WAITING' && watching.room.room.id === room.room.id) {
      const returned = returnHost(room.room.id, connectionId);
      return HttpResponse.json(toAdmission(returned.room, returned.host, true));
    }
    if (watching) return alreadyWatching();
    const member = createMember(requester, 'VIEWER', connectionId);
    return HttpResponse.json(toAdmission(addMember(room.room.id, member), member));
  }),

  http.get('/api/rooms/:roomId', ({request, params}) =>
    asMember(request, params.roomId, ({room}) => HttpResponse.json(toRoomState(room))),
  ),

  http.delete('/api/rooms/:roomId/members/me', ({request, params}) =>
    asMember(
      request,
      params.roomId,
      ({room, member}) => {
        removeMember(room.room.id, member, 'HOST_LEFT');
        return new HttpResponse(null, {status: 204});
      },
      () => fail(409, 'MoplException', '오래된 참여 ID입니다.'),
    ),
  ),

  http.post('/api/rooms/:roomId/close', ({request, params}) =>
    asMember(request, params.roomId, ({room, member}) => {
      if (member.role !== 'HOST') return forbidden();
      closeRoom(room.room.id, 'HOST_CLOSED');
      return new HttpResponse(null, {status: 204});
    }),
  ),

  http.put('/api/rooms/:roomId/queue', async ({request, params}) => {
    const {playlistId, expectedVersion} = (await request.json()) as RoomQueueLoadRequest;
    return asHost(request, params.roomId, expectedVersion, ({room}) => {
      const playlist = db.playlists.find(({id}) => id === playlistId);
      if (playlist?.contentId !== room.room.contentId) return notFound();
      return changeQueue(room.room.id, () => playlist.items.map(({video}) => toQueueItem(video)));
    });
  }),

  http.post('/api/rooms/:roomId/queue/items', async ({request, params}) => {
    const {url, expectedVersion} = (await request.json()) as RoomQueueAddRequest;
    return asHost(request, params.roomId, expectedVersion, ({room}) => {
      const {video, error} = checkLink(url);
      if (!video) return error;
      if (room.queue.some(item => item.video.youtubeVideoId === video.youtubeVideoId)) {
        return fail(409, 'MoplException', '이미 재생 목록에 있는 영상입니다.');
      }
      return changeQueue(room.room.id, queue => [...queue, toQueueItem(video)]);
    });
  }),

  http.delete('/api/rooms/:roomId/queue/items/:itemId', ({request, params}) => {
    const expectedVersion = Number(new URL(request.url).searchParams.get('expectedVersion'));
    return asHost(request, params.roomId, expectedVersion, ({room}) => {
      if (!room.queue.some(({id}) => id === params.itemId)) return notFound();
      if (room.playback.itemId === params.itemId) {
        return fail(409, 'MoplException', '선택한 영상은 다른 영상을 고른 뒤에 뺄 수 있습니다.');
      }
      return changeQueue(room.room.id, queue => queue.filter(({id}) => id !== params.itemId));
    });
  }),
];
