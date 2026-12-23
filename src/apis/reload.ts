import type {QueryClient, QueryKey} from '@tanstack/react-query';

/**
 * 새 데이터가 왔을 때 화면에 쓰이는 조회를 다시 불러온다.
 *
 * 데이터가 없는 첫 조회가 진행 중이면 invalidateQueries는 그 요청을 그대로 쓴다. 서버가 새 데이터가 오기 전에
 * 만든 응답일 수 있으므로, 끝난 뒤 한 번 더 불러온다.
 */
export async function reloadQueries(queryClient: QueryClient, queryKey: QueryKey) {
  const fetching = queryClient.getQueryCache().findAll({queryKey, fetchStatus: 'fetching'});
  if (fetching.some(({state}) => state.data === undefined)) await queryClient.invalidateQueries({queryKey});
  await queryClient.invalidateQueries({queryKey});
}
