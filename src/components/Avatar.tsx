import clsx from 'clsx';
import avatarIcon from '@/assets/icons/avatar.svg';

interface AvatarProps {
  imageUrl: string | null;
  className?: string;
}

/** 프로필 사진. 이름과 함께 쓰므로 대체 문구는 비운다. */
export default function Avatar({imageUrl, className}: AvatarProps) {
  return (
    <img
      src={imageUrl ?? avatarIcon}
      alt=''
      className={clsx('shrink-0 rounded-full border border-white/10 bg-gray-600 object-cover', className)}
    />
  );
}
