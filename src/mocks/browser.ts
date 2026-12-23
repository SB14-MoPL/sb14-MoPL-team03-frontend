import {setupWorker} from 'msw/browser';
import {handlers} from './handlers';
import {notify} from './notify';
import {broadcastServerEvent, dropEventStreams} from './realtime/eventStream';
import {broadcast, dropConnections} from './realtime/stompServer';
import {sweepRooms} from './roomActions';

// 화면 이동과 정적 파일은 그대로 통과시킨다. Mock에 없는 API는 handlers가 오류로 막는다.
// 닫힌 창의 참여자를 시청룸에서 내보낸다.
setInterval(() => void sweepRooms(), 1_000);

export const startMockWorker = () => setupWorker(...handlers).start({quiet: true, onUnhandledFrame: 'bypass'});

// 개발자 도구 콘솔에서 재연결과 수신을 확인할 때 쓴다. 쓰는 법은 docs/realtime.md에 있다.
Object.assign(window, {
  moplMock: {
    disconnect: () => {
      dropConnections();
      dropEventStreams();
    },
    broadcast,
    notify,
    sendServerEvent: broadcastServerEvent,
  },
});
