import {type ComponentProps, useId} from 'react';

interface TextAreaFieldProps extends ComponentProps<'textarea'> {
  label: string;
  value: string;
  maxLength: number;
}

/** 여러 줄 입력. 라벨 오른쪽에 글자 수(입력/최대)를 보여준다. */
export default function TextAreaField({label, ...props}: TextAreaFieldProps) {
  const id = useId();
  return (
    <div className='flex flex-col gap-2.5'>
      <div className='flex items-center justify-between px-1'>
        <label htmlFor={id} className='text-body3-sb text-gray-300'>
          {label}
        </label>
        <span className='text-body3-m text-gray-400 tabular-nums'>
          {props.value.length}/{props.maxLength}
        </span>
      </div>
      <textarea
        id={id}
        className='h-[110px] w-full resize-none rounded-xl border-[1.5px] border-gray-800 bg-gray-900 px-5 py-3.5 text-body2-m-140 text-gray-50 placeholder:text-gray-400 focus:border-pink-600 focus:outline-none'
        {...props}
      />
    </div>
  );
}
