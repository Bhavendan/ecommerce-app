import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export function Spinner({ className }) {
  return (
    <Loader2
      className={cn('h-5 w-5 animate-spin text-blue-600', className)}
      aria-hidden="true"
    />
  );
}

export function LoadingState({ label = 'Loading...', className }) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center',
        className
      )}
    >
      <Spinner className="h-6 w-6" />
      <p className="text-xs font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 5, label = 'Loading records...' }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      <div className="divide-y divide-slate-200">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div
                key={colIdx}
                className="h-3.5 flex-1 animate-pulse rounded bg-slate-200"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardGridSkeleton({ cards = 8, label = 'Loading catalog...' }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {Array.from({ length: cards }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="h-36 w-full animate-pulse border-b border-slate-200 bg-slate-100" />
          <div className="p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="h-5 w-20 animate-pulse rounded bg-slate-200" />
              <div className="h-5 w-24 animate-pulse rounded bg-slate-200" />
            </div>
            <div className="mt-4 h-5 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-3.5 w-full animate-pulse rounded bg-slate-100" />
            <div className="mt-1.5 h-3.5 w-2/3 animate-pulse rounded bg-slate-100" />
            <div className="mt-5 h-6 w-24 animate-pulse rounded bg-slate-200" />
          </div>
        </div>
      ))}
    </div>
  );
}
