import {useEffect, useState} from 'react';
import searchIcon from '@/assets/icons/search.svg';

interface SearchInputProps {
  label: string;
  /** 입력을 잠시 멈추면 앞뒤 공백을 뺀 검색어를 넘긴다. */
  onSearch: (keyword: string) => void;
}

export default function SearchInput({label, onSearch}: SearchInputProps) {
  const [text, setText] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text, onSearch]);

  return (
    <div className='relative w-full max-w-full md:w-[331px]'>
      <input
        value={text}
        onChange={event => setText(event.target.value)}
        maxLength={50}
        placeholder={label}
        aria-label={label}
        className='h-[42px] w-full rounded-full bg-gray-800/50 pr-12 pl-5 text-body3-m text-white placeholder:text-gray-400'
      />
      <img src={searchIcon} alt='' className='pointer-events-none absolute top-1/2 right-4 size-6 -translate-y-1/2' />
    </div>
  );
}
