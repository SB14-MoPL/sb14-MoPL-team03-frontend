import {QueryClientProvider} from '@tanstack/react-query';
import {render} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {createMemoryRouter, RouterProvider} from 'react-router';
import {createQueryClient} from '@/apis/queryClient';
import App from '@/App';
import {db} from '@/mocks/db';
import {useAuthStore} from '@/stores/authStore';

/** Mock 서버와 화면을 모두 로그인한 상태로 만든다. */
export function signInAs(email: string) {
  const user = db.users.find(candidate => candidate.email === email)!;
  db.session = {userId: user.id, accessToken: 'test-token'};
  useAuthStore.getState().setSession({userDto: user, accessToken: 'test-token', temporaryPasswordUsed: false});
}

export function renderApp(path: string) {
  const router = createMemoryRouter([{path: '*', element: <App />}], {initialEntries: [path]});
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return Object.assign(userEvent.setup(), {router});
}
