import { useState } from 'react';
import { Package } from 'lucide-react';
import { isSafeAssetUrl } from '../lib/format.ts';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
}

export function SafeImage({ src, alt, className = '', imgClassName = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const valid = isSafeAssetUrl(src) && !failed;

  if (!valid) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-surface-subtle text-ink-muted p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-6 h-6 mb-2 opacity-50" strokeWidth={1.5} />
        <span className="text-xs font-medium line-clamp-2 max-w-[180px]">{alt}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-surface-subtle ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
}
