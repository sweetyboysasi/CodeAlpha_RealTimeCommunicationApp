import React from 'react';
import { getInitials, getPresetGradient } from '../utils/format';

interface AvatarProps {
  name: string;
  profileImage?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-xl',
};

export function Avatar({ name, profileImage = '', size = 'md', className = '' }: AvatarProps) {
  const [imgFailed, setImgFailed] = React.useState(false);
  const preset = getPresetGradient(profileImage);
  const isImage = profileImage.startsWith('data:image/') && !imgFailed;

  React.useEffect(() => {
    setImgFailed(false);
  }, [profileImage]);

  if (isImage) {
    return (
      <img
        src={profileImage}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 ${className}`}
      />
    );
  }

  const bg = preset ? `bg-gradient-to-br ${preset}` : 'bg-slate-800 dark:bg-blue-600';
  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} ${bg} rounded-full flex items-center justify-center font-semibold text-white shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
