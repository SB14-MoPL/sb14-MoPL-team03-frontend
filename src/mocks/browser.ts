import {setupWorker} from 'msw/browser';
import {handlers} from './handlers';

// 화면 이동과 정적 파일은 그대로 통과시킨다. Mock에 없는 API는 handlers가 오류로 막는다.
export const startMockWorker = () => setupWorker(...handlers).start({quiet: true, onUnhandledFrame: 'bypass'});
