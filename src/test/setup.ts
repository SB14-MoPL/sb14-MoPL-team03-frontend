// @ts-expect-error 앱 타입 설정에는 Node 타입을 넣지 않았다.
import {File as NodeFile} from 'node:buffer';
import '@testing-library/jest-dom/vitest';
import {cleanup} from '@testing-library/react';
import {setupServer} from 'msw/node';
import {afterAll, afterEach, beforeAll, vi} from 'vitest';
import {handlers} from '@/mocks/handlers';
import {resetDb} from '@/mocks/db';
import {useAuthStore} from '@/stores/authStore';

export const server = setupServer(...handlers);

// Node가 multipart 본문을 읽을 때 jsdom의 File을 만나면 실패한다. 읽는 동안만 Node의 File로 바꾼다.
const readFormData = Request.prototype.formData;
Request.prototype.formData = async function (this: Request) {
  const jsdomFile = globalThis.File;
  globalThis.File = NodeFile;
  try {
    return await readFormData.call(this);
  } finally {
    globalThis.File = jsdomFile;
  }
};

/** jsdom에는 IntersectionObserver가 없다. 관찰 중인 콜백을 모아 두고 scrollToEnd로 부른다. */
const observers = new Set<() => void>();
vi.stubGlobal(
  'IntersectionObserver',
  class {
    #notify: () => void;
    constructor(callback: (entries: {isIntersecting: boolean}[]) => void) {
      this.#notify = () => callback([{isIntersecting: true}]);
    }
    observe() {
      observers.add(this.#notify);
    }
    disconnect() {
      observers.delete(this.#notify);
    }
  },
);
export const scrollToEnd = () => [...observers].forEach(notify => notify());

beforeAll(() => server.listen({onUnhandledFrame: 'error'}));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetDb();
  localStorage.clear(); // 시청룸 Mock
  useAuthStore.setState(useAuthStore.getInitialState());
});
afterAll(() => server.close());
