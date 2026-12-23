/** 지난 시간을 방금 전, 5분 전, 3시간 전, 2일 전처럼 보여준다. */
export function timeAgo(dateTime: string) {
  const minutes = Math.floor((Date.now() - Date.parse(dateTime)) / 60_000);
  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / 1440)}일 전`;
}
