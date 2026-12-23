import {setupWorker} from 'msw/browser';
import {handlers} from './handlers';

// Mock에 없는 API는 proxy로 넘어가 502가 되므로 따로 경고하지 않는다.
export const startMockWorker = () => setupWorker(...handlers).start({quiet: true, onUnhandledFrame: 'bypass'});
