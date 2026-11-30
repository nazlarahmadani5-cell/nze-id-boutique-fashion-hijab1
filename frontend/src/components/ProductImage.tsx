import { useState } from 'react';
import { Shirt } from 'lucide-react';
import { resolveProductImage } from '../lib/format.ts';
import type { ProductCategory } from '../types.ts';

interface ProductImageProps {
  src?: string | null;
  alt: string;
  category: ProductCategory;
  className?: string;
}

export function ProductImage({ src, alt, category, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveProductImage(src, category);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3EFEA] to-[#E7E5E4] text-[#57534E] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="w-8 h-8 text-[#C26D53] mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide text-[#57534E]">{category}</span>
        <span className="text-xs text-[#78716C] mt-0.5 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
