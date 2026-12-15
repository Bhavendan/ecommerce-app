import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

function buildPageWindow(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx);
  }

  const pages = new Set([0, totalPages - 1, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((p) => p >= 0 && p < totalPages).sort((a, b) => a - b);

  const items = [];
  for (let i = 0; i < sorted.length; i += 1) {
    const p = sorted[i];
    if (i > 0 && p - sorted[i - 1] > 1) {
      items.push(`ellipsis-${sorted[i - 1]}-${p}`);
    }
    items.push(p);
  }
  return items;
}

export function Pagination({
  page = 0,
  totalPages = 0,
  totalElements = 0,
  pageSize,
  currentCount,
  loading = false,
  onPageChange,
}) {
  if (totalPages <= 1 && totalElements === 0) {
    return null;
  }

  const isFirst = page <= 0;
  const isLast = totalPages === 0 || page >= totalPages - 1;
  const pageItems = buildPageWindow(page, totalPages);

  const hasRange =
    typeof pageSize === 'number' &&
    pageSize > 0 &&
    typeof currentCount === 'number' &&
    currentCount > 0;
  const rangeStart = hasRange ? page * pageSize + 1 : null;
  const rangeEnd = hasRange ? page * pageSize + currentCount : null;

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs text-slate-500">
        {hasRange ? (
          <>
            Showing{' '}
            <span className="font-medium text-slate-900">
              {rangeStart}–{rangeEnd}
            </span>{' '}
            of <span className="font-medium text-slate-900">{totalElements}</span> ·{' '}
          </>
        ) : (
          typeof totalElements === 'number' && (
            <span>{totalElements} total records · </span>
          )
        )}
        Page <span className="font-medium text-slate-900">{totalPages > 0 ? page + 1 : 0}</span> of{' '}
        <span className="font-medium text-slate-900">{totalPages}</span>
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || isFirst}
          onClick={() => onPageChange?.(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </Button>

        {totalPages > 1 && (
          <div className="hidden items-center gap-1 sm:flex">
            {pageItems.map((item) => {
              if (typeof item === 'string') {
                return (
                  <span key={item} className="px-1.5 text-xs text-slate-400">
                    …
                  </span>
                );
              }
              const isActive = item === page;
              return (
                <button
                  key={item}
                  type="button"
                  disabled={loading || isActive}
                  aria-label={`Page ${item + 1}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onPageChange?.(item)}
                  className={
                    isActive
                      ? 'inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white'
                      : 'inline-flex h-8 min-w-[2rem] items-center justify-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50'
                  }
                >
                  {item + 1}
                </button>
              );
            })}
          </div>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || isLast}
          onClick={() => onPageChange?.(page + 1)}
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
