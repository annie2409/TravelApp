'use client';
import Image from 'next/image';
import { useAvatarSource } from '@/lib/useAvatarSource';

const COLORS = [
  'bg-amber-700', 'bg-blue-700', 'bg-emerald-700', 'bg-purple-700',
  'bg-rose-700', 'bg-teal-700', 'bg-indigo-700', 'bg-orange-700',
];

function getColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return COLORS[Math.abs(hash) % COLORS.length];
}

interface Props {
  name: string;
  avatar?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'profile';
  className?: string;
}

const sizes = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-12 h-12 text-base',
  profile: 'w-24 h-24 text-2xl',
};

export default function Avatar({ name, avatar, size = 'md', className = '' }: Props) {
  const { src, onError } = useAvatarSource(avatar);
  const initials = name
    .split(' ')
    .map(p => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (src) {
    return (
      <Image
        unoptimized
        width={96}
        height={96}
        src={src}
        onError={onError}
        referrerPolicy="no-referrer"
        alt={name}
        title={name}
        className={`${sizes[size]} rounded-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size]} ${getColor(name)} rounded-full flex items-center justify-center font-bold text-white flex-shrink-0 ${className}`}
      title={name}
    >
      {initials}
    </div>
  );
}
