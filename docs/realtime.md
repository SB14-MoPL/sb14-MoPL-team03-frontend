# 실시간 연결

WebSocket(STOMP)과 SSE를 쓰는 코드입니다. 시청룸, 공개 채팅, 메시지, 알림이 함께 씁니다.

| 위치 | 내용 |
|---|---|
| `src/realtime/hooks.ts` | 화면이 쓰는 훅 |
| `src/realtime/realtimeClient.ts` | 연결 시작과 종료, 구독 목록, 토큰 재발급 |
| `src/realtime/stompSocket.ts` | `@stomp/stompjs`를 쓰는 유일한 파일 |
| `src/realtime/eventStream.ts` | fetch로 읽는 SSE. EventSource는 Authorization 헤더를 보낼 수 없어 쓰지 않습니다. |
| `src/stores/realtimeStore.ts` | 연결 상태와 `connectionId` |
| `src/mocks/realtime` | Mock STOMP 서버와 SSE |

## 연결

`App`이 연결을 시작하므로 화면에서는 연결하지 않습니다. 로그인하면 `/ws`와 `/api/sse`에 연결하고, 로그아웃하거나 회원이 바뀌면 닫습니다. 끊기면 1초부터 최대 30초까지 간격을 늘리며 다시 연결합니다. 토큰이 재발급돼도 살아 있는 연결은 그대로 둡니다. 시청룸은 연결이 끊기면 퇴장으로 처리하기 때문입니다. 새 토큰은 다음에 다시 연결할 때 씁니다. 서버가 옛 토큰을 거절해 연결하지 못한 상태였다면 토큰을 재발급받아 바로 다시 연결합니다.

## 화면에서 쓰기

```tsx
const status = useRealtimeStore(state => state.status); // disconnected, connecting, connected, reconnecting
const connectionId = useRealtimeStore(state => state.connectionId); // 시청룸을 만들거나 입장할 때 보낸다

useSubscription<ChatMessage>(
  `/sub/rooms/${roomId}/chat`, // null이면 듣지 않는다
  message => addMessage(message),
  () => refetchRoom(), // 구독할 때마다 부른다
);
useServerEvent<NotificationDto>('notifications', () => refetchNotifications(), () => refetchNotifications());

const isSent = publish(`/pub/rooms/${roomId}/chat`, {content}); // 연결이 없으면 false
```

- 끊긴 동안의 메시지는 다시 오지 않습니다. 세 번째 인자인 `onReady`에서 최신 데이터를 다시 조회합니다. 처음 구독했을 때도 부르므로 조회와 구독 사이에 온 메시지도 놓치지 않습니다.
- 다시 조회할 때는 `src/apis/reload.ts`의 `reloadQueries`를 씁니다. `invalidateQueries`는 첫 조회가 진행 중이면 그 요청을 그대로 써서 새 데이터가 빠질 수 있습니다.
- 한계: `onReady`는 구독 요청을 보낸 직후에 부릅니다. 서버가 구독을 등록했다는 신호가 계약에 없어, 등록되기 전에 조회가 먼저 처리되면 그 사이의 메시지를 놓칠 수 있습니다. 백엔드와 신호를 정하면 고칩니다.
- JSON이 아닌 본문은 건너뛰고 연결을 유지합니다.
- `connectionId`는 다시 연결하면 바뀝니다.
- 실패한 명령의 오류는 `ROOM_CONTROL`(`/user/queue/room-control`)을 구독해 받습니다.
- 같은 ID의 SSE 이벤트는 한 번만 전달합니다. STOMP 메시지는 거르지 않으므로 이력과 겹칠 수 있는 화면이 ID로 거릅니다.

## Mock에 채널 더하기

`src/mocks/realtime/channels`에 영역별 파일을 만들고 `index.ts`의 `channels`에 넣습니다. Mock에 없는 채널을 쓰면 콘솔에 오류가 나옵니다.

```ts
export const roomChannels = [
  onSubscribe('/sub/rooms/:roomId/chat', ({connection, params}) => isMember(connection.user.id, params.roomId)),
  onPublish<{content: string}>('/pub/rooms/:roomId/chat', ({connection, params, body}) =>
    broadcast({destination: `/sub/rooms/${params.roomId}/chat`, body: toChatMessage(connection.user, body.content)}),
  ),
  onDisconnect(connection => leaveRoom(connection.connectionId)),
];
```

- `broadcast`와 `broadcastServerEvent`는 다른 탭에도 보냅니다. 탭 두 개를 열어 서로 다른 회원으로 로그인하면 주고받는 것을 볼 수 있습니다.
- 회원에게 알림을 보내는 Mock은 `src/mocks/notify.ts`의 `notify`를 씁니다.
- Mock 데이터는 탭마다 따로입니다. 메시지, 알림, 팔로우, 작품 삭제, 회원 잠금과 권한은 모든 탭에 반영됩니다. 다른 데이터도 다른 탭에서 바꿔야 하면 `inAllTabs`로 만든 함수에서 바꿉니다.
- 시청룸은 모든 탭이 함께 쓰도록 `localStorage`에 둡니다(`src/mocks/rooms.ts`). 창을 닫거나 새로고침하면 1초 안에 참여자는 퇴장되고 방장은 30초 동안 재접속 대기가 됩니다. 방을 처음 상태로 되돌리려면 `mopl-mock-rooms`를 지웁니다.
- 새 탭은 주소를 직접 입력해서 엽니다. 탭을 복제하면 로그인 상태도 복사됩니다.

개발자 도구 콘솔에서 쓸 수 있는 함수입니다.

```js
moplMock.disconnect(); // 이 탭의 연결을 끊어 재연결을 확인한다
moplMock.broadcast({destination: '/sub/...', body: {}});
moplMock.notify({userId: '...', kind: 'FOLLOW', title: '새 팔로워', content: '...'}); // 알림을 남기고 SSE로 보낸다
moplMock.sendServerEvent({userId: '...', event: 'notifications', data: {}});
```
