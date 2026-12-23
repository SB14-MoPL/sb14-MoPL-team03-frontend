import Button from '@/components/ui/Button';

/** 방 상태를 다시 조회하지 못했을 때, 보고 있던 화면 위에 띄우는 안내 */
export default function SyncError({isRetrying, onRetry}: {isRetrying: boolean; onRetry: () => void}) {
  return (
    <div
      role='alert'
      className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-800 bg-gray-900 px-4 py-3 text-body2-m-140 text-gray-100'
    >
      <p>방의 최신 상태를 불러오지 못했습니다. 지금 보이는 내용이 실제와 다를 수 있습니다.</p>
      <Button variant='secondary' disabled={isRetrying} onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
