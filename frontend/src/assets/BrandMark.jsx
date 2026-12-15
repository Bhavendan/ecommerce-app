import { Boxes } from 'lucide-react';
import { cn } from '../utils/cn';

export function BrandMark({ className, compact = false }) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
        <Boxes className="h-4.5 w-4.5" />
      </span>
      {!compact && (
        <div className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight text-slate-900">
            CommerceOps
          </span>
          <span className="block text-[11px] font-medium text-slate-500">
            Order &amp; Inventory
          </span>
        </div>
      )}
    </div>
  );
}
