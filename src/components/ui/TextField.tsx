import {type ComponentProps, useId} from 'react';

interface TextFieldProps extends ComponentProps<'input'> {
  label: string;
  error?: string;
  /** 라벨 오른쪽에 글자 수(입력/최대)를 보여준다. value와 maxLength가 필요하다. */
  showCount?: boolean;
}

export default function TextField({label, error, showCount = false, ...props}: TextFieldProps) {
  const id = useId();
  return (
    <div className='flex flex-col gap-2.5'>
      <div className='flex items-center justify-between px-1'>
        <label htmlFor={id} className='text-body3-sb text-gray-300'>
          {label}
        </label>
        {showCount && (
          <span className='text-body3-m text-gray-400 tabular-nums'>
            {String(props.value).length}/{props.maxLength}
          </span>
        )}
      </div>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error && `${id}-error`}
        className='h-[54px] w-full rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 text-body2-m text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        {...props}
      />
      {error && (
        <p id={`${id}-error`} role='alert' className='px-1 text-body3-m-150 text-pink-400'>
          {error}
        </p>
      )}
    </div>
  );
}
