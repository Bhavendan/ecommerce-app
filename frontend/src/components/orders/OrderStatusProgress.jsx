import { Check, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { cn } from '../../utils/cn';
import { formatDateTime } from '../../utils/formatters';

const FULFILLMENT_STEPS = [
  { key: 'PENDING', label: 'Pending', description: 'Order placed', icon: Clock },
  { key: 'CONFIRMED', label: 'Confirmed', description: 'Order verified', icon: Check },
  { key: 'SHIPPED', label: 'Shipped', description: 'Dispatched for delivery', icon: Truck },
  { key: 'DELIVERED', label: 'Delivered', description: 'Completed', icon: PackageCheck },
];

export function OrderStatusProgress({ status, statusHistory = [] }) {
  const isCancelled = status === 'CANCELLED';

  const timestampByStatus = statusHistory.reduce((acc, entry) => {
    if (entry?.newStatus && entry?.changedAt) {
      acc[entry.newStatus] = entry.changedAt;
    }
    return acc;
  }, {});

  const cancelledEntry = statusHistory.find((entry) => entry?.newStatus === 'CANCELLED');

  let activeIndex = FULFILLMENT_STEPS.findIndex((step) => step.key === status);
  if (isCancelled) {
    activeIndex = 0;
    FULFILLMENT_STEPS.forEach((step, idx) => {
      if (timestampByStatus[step.key]) {
        activeIndex = idx;
      }
    });
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Fulfillment Progress</h3>
          <p className="text-xs text-slate-500">
            Live order stage based on verified backend status transitions
          </p>
        </div>
        {isCancelled && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Cancelled
          </span>
        )}
      </div>

      <ol
        aria-label="Order status progression"
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {FULFILLMENT_STEPS.map((step, index) => {
          const Icon = step.icon;
          const isCompleted =
            !isCancelled && (status === 'DELIVERED' ? index <= activeIndex : index < activeIndex);
          const isCurrent = !isCancelled && status !== 'DELIVERED' && index === activeIndex;
          const wasReachedBeforeCancel = isCancelled && index <= activeIndex;
          const stepTime = timestampByStatus[step.key];

          return (
            <li
              key={step.key}
              className={cn(
                'relative flex items-start gap-3 rounded-lg border p-3 transition-colors',
                isCompleted && 'border-emerald-200 bg-emerald-50/50',
                isCurrent && 'border-blue-300 bg-blue-50/60',
                wasReachedBeforeCancel && 'border-slate-200 bg-slate-50',
                !isCompleted && !isCurrent && !wasReachedBeforeCancel && 'border-slate-200 bg-white opacity-70'
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                  isCompleted && 'border-emerald-600 bg-emerald-600 text-white',
                  isCurrent && 'border-blue-600 bg-blue-600 text-white',
                  wasReachedBeforeCancel && 'border-slate-400 bg-slate-200 text-slate-700',
                  !isCompleted && !isCurrent && !wasReachedBeforeCancel && 'border-slate-300 bg-slate-50 text-slate-400'
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-xs font-semibold',
                    isCurrent
                      ? 'text-blue-900'
                      : isCompleted
                      ? 'text-emerald-900'
                      : 'text-slate-800'
                  )}
                >
                  {step.label}
                </p>
                <p className="text-[11px] text-slate-500">{step.description}</p>
                {stepTime && (
                  <p className="mt-1 text-[11px] font-medium text-slate-600">
                    {formatDateTime(stepTime)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {isCancelled && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <span>
            This order was cancelled and reserved inventory was released back to stock.
          </span>
          {cancelledEntry?.changedAt && (
            <span className="font-medium text-rose-900">
              Cancelled on {formatDateTime(cancelledEntry.changedAt)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
