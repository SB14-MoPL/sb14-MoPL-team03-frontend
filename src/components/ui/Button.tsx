import clsx from 'clsx';
import type {ComponentProps} from 'react';

const VARIANTS = {
  primary: 'bg-pink-600 text-white hover:bg-pink-700',
  secondary: 'bg-gray-700 text-white hover:bg-gray-600',
};
const SIZES = {
  sm: 'h-[34px] rounded-lg px-3 text-body3-b',
  lg: 'h-[54px] w-full rounded-xl px-4 text-body2-sb',
};

interface ButtonProps extends ComponentProps<'button'> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

export default function Button({variant = 'primary', size = 'sm', className, ...props}: ButtonProps) {
  return (
    <button
      type='button'
      className={clsx(
        'shrink-0 whitespace-nowrap transition-colors disabled:opacity-40',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}
