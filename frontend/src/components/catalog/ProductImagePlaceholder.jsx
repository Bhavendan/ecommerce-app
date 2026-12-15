import { useState } from 'react';
import { Package } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Renders an existing backend product image if present, or an honest neutral
 * placeholder frame when no image URL is provided by ProductDto.
 */
export function ProductImagePlaceholder({
  productId,
  name,
  categoryName,
  imageUrl,
  inStock = true,
  size = 'md',
  className,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(imageUrl) && !imgFailed;

  const heightClass = size === 'lg' ? 'h-56 sm:h-64' : 'h-36';
  const iconClass = size === 'lg' ? 'h-10 w-10' : 'h-7 w-7';

  return (
    <div
      className={cn(
        'relative flex w-full items-center justify-center overflow-hidden border-b border-slate-200 bg-slate-100/80 text-slate-400',
        heightClass,
        !inStock && 'bg-slate-100 text-slate-300',
        className
      )}
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt={name || 'Product image'}
          onError={() => setImgFailed(true)}
          className={cn(
            'h-full w-full object-cover',
            !inStock && 'opacity-60 grayscale'
          )}
        />
      ) : (
        <div className="flex flex-col items-center gap-1.5 px-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-xs">
            <Package className={iconClass} aria-hidden="true" />
          </div>
          <span className="text-[11px] font-medium text-slate-600">
            {categoryName || 'Catalog Item'}
          </span>
          <span className="text-[10px] text-slate-500">
            No image provided
          </span>
        </div>
      )}

      {productId != null && (
        <span className="absolute left-3 top-3 rounded-md border border-slate-200 bg-white/95 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
          #{productId}
        </span>
      )}

      {!inStock && (
        <span className="absolute right-3 top-3 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
          Unavailable
        </span>
      )}
    </div>
  );
}
