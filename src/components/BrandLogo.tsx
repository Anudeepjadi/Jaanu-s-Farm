import React, { useState } from 'react';
import { Store } from 'lucide-react';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'w-8 h-8',
  sm: 'w-10 h-10',
  md: 'w-16 h-16',
  lg: 'w-28 h-28',
  xl: 'w-44 h-44 sm:w-52 sm:h-52',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  ring = true,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-full bg-white overflow-hidden flex items-center justify-center shrink-0 ${
        ring ? 'ring-1 ring-[#D9C79B] shadow-sm' : ''
      } ${className}`}
    >
      {!failed ? (
        <img
          src="/assets/icons/Janus_farms.jpeg"
          alt="Jaanu's Farm - Pure as Mother's Milk"
          onError={() => setFailed(true)}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain scale-[1.06]"
        />
      ) : (
        <Store className="w-1/2 h-1/2 text-[#13361C]" />
      )}
    </div>
  );
};
