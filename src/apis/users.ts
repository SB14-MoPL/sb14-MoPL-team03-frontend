import {useMutation} from '@tanstack/react-query';
import {client} from './client';
import type {ChangePasswordRequest} from './types';

export function useChangePassword() {
  return useMutation({
    mutationFn: ({userId, ...request}: ChangePasswordRequest & {userId: string}) =>
      client.patch(`/api/users/${userId}/password`, request),
  });
}
