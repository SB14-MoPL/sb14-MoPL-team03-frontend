import type {UseInfiniteQueryResult} from '@tanstack/react-query';
import {type ReactNode, useEffect, useRef} from 'react';
import Button from './Button';

interface InfiniteScrollProps {
  query: Pick<
    UseInfiniteQueryResult,
    'hasNextPage' | 'isFetching' | 'isFetchingNextPage' | 'isFetchNextPageError' | 'fetchNextPage'
  >;
  /** 스크롤이 생기도록 높이를 정하는 클래스를 넘긴다. */
  className: string;
  children: ReactNode;
}

/** 정해진 높이 안에서 스크롤하고, 끝에 가까워지면 다음 목록을 자동으로 불러온다. */
export default function InfiniteScroll({query, className, children}: InfiniteScrollProps) {
  const {hasNextPage, isFetching, isFetchingNextPage, isFetchNextPageError, fetchNextPage} = query;
  const boxRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canLoadMore = hasNextPage && !isFetching && !isFetchNextPageError;

  useEffect(() => {
    if (!canLoadMore || !endRef.current) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) void fetchNextPage();
      },
      {root: boxRef.current, rootMargin: '200px'},
    );
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, [canLoadMore, fetchNextPage]);

  return (
    <div ref={boxRef} className={`overflow-y-auto ${className}`}>
      {children}
      <div ref={endRef} className='flex justify-center text-body3-m text-gray-400'>
        {isFetchingNextPage && (
          <p role='status' className='py-4'>
            불러오는 중…
          </p>
        )}
        {isFetchNextPageError && !isFetching && (
          <Button variant='secondary' className='my-4' onClick={() => void fetchNextPage()}>
            이어서 불러오지 못했습니다. 다시 시도
          </Button>
        )}
      </div>
    </div>
  );
}
