import { useState } from 'react';
import { getInitials } from '../types/models';

interface AvatarImageProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-24 h-24 text-2xl',
};

export function AvatarImage({ src, name, size = 'md', className = '' }: AvatarImageProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${name} profile portrait`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover object-center shrink-0 bg-[#E4E7EC] ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} avatar initials`}
      className={`${SIZE_CLASSES[size]} rounded-full shrink-0 bg-[#1E3A5F] text-white font-semibold flex items-center justify-center select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
