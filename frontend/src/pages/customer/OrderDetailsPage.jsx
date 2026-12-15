import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Info,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Dialog,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../../components/ui';
import { OrderStatusProgress } from '../../components/orders/OrderStatusProgress';
import {
  OrderItemsPanel,
  ShippingSnapshotCard,
  StatusHistoryCard,
} from '../../components/orders/OrderSummaryPanels';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { cancelOrder, getOrderById } from '../../services/orderService';
import { parseApiError } from '../../utils/errorUtils';
import { cn } from '../../utils/cn';
import {
  canCancelOrder,
  formatCurrency,
  formatDateTime,
  getOrderStatusBadgeVariant,
} from '../../utils/formatters';

export function OrderDetailsPage() {
  const { orderId } = useParams();
  const { notify } = useToast();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelNotice, setCancelNotice] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchOrder = useCallback(() => getOrderById(orderId), [orderId]);

  const {
    data: order,
    loading,
    error,
    reload: loadOrder,
  } = useAsyncResource(fetchOrder, {
    errorFallback: 'Failed to load order details.',
  });

  useDocumentTitle(order ? `Order #${order.id}` : 'Order Details');

  const handleConfirmCancel = async () => {
    if (!order) return;
    setCancelling(true);
    setCancelError('');
    setCancelNotice('');
    try {
      await cancelOrder(order.id);
      const message = `Order #${order.id} has been cancelled and reserved stock has been released.`;
      setCancelNotice(message);
      notify({
        variant: 'success',
        title: 'Order cancelled',
        description: message,
      });
      setCancelOpen(false);
      await loadOrder();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to cancel order.');
      setCancelError(parsed.message);
      notify({
        variant: 'error',
        title: 'Cancellation failed',
        description: parsed.message,
      });
    } finally {
      setCancelling(false);
    }
  };

  if (loading && !order) {
    return <LoadingState label="Loading order details..." />;
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to My Orders
        </Link>
        <ErrorState
          title="Order unavailable"
          message={error || 'Order not found.'}
          onRetry={loadOrder}
        />
      </div>
    );
  }

  const eligibleForCancel = canCancelOrder(order.status);
  const totalUnits = (order.items || []).reduce(
    (sum, item) => sum + (item.quantity || 0),
    0
  );

  return (
    <div className="space-y-6">
      <nav aria-label="Order breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link to="/orders" className="font-medium text-slate-600 hover:text-slate-900">
          My Orders
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <span className="font-medium text-slate-900">Order #{order.id}</span>
      </nav>

      <PageHeader
        title={`Order #${order.id}`}
        description={`Placed on ${formatDateTime(order.orderDate)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadOrder}
              disabled={loading}
              aria-busy={loading}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Link
              to="/orders"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              My Orders
            </Link>
            {eligibleForCancel && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  setCancelError('');
                  setCancelOpen(true);
                }}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel Order
              </Button>
            )}
          </div>
        }
      />

      {cancelNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span>{cancelNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCancelNotice('')}
            className="font-medium text-emerald-800 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Order Status</p>
            <div className="mt-2">
              <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                {order.status}
              </Badge>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Order Date</p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900">
              {formatDateTime(order.orderDate)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Items Ordered</p>
            <p className="mt-1.5 text-sm font-semibold text-slate-900">
              {order.items?.length ?? 0} line(s) · {totalUnits} unit(s)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Amount</p>
            <p className="mt-1.5 text-lg font-semibold text-slate-900">
              {formatCurrency(order.totalAmount)}
            </p>
          </CardContent>
        </Card>
      </div>

      <OrderStatusProgress
        status={order.status}
        statusHistory={order.statusHistory}
      />

      {!eligibleForCancel && order.status !== 'CANCELLED' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span>
            Orders in <strong className="text-slate-900">{order.status}</strong> status can no
            longer be cancelled.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <OrderItemsPanel items={order.items} totalAmount={order.totalAmount} />
        </div>
        <div className="space-y-6">
          <ShippingSnapshotCard order={order} />
          <StatusHistoryCard history={order.statusHistory} />
        </div>
      </div>

      <Dialog
        open={cancelOpen}
        onClose={() => !cancelling && setCancelOpen(false)}
        title={`Cancel Order #${order.id}`}
        description="This releases reserved inventory and marks the order as CANCELLED."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelOpen(false)}
              disabled={cancelling}
            >
              Keep Order
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={cancelling}
              onClick={handleConfirmCancel}
            >
              Confirm Cancellation
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-700">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">Order #{order.id}</span>
              <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                {order.status}
              </Badge>
            </div>
            <p className="mt-1.5 text-slate-600">
              {totalUnits} unit(s) · Total{' '}
              <strong className="text-slate-900">
                {formatCurrency(order.totalAmount)}
              </strong>
            </p>
          </div>
          <p className="text-xs text-slate-600">
            Cancelling will immediately release all reserved stock back to available
            inventory. This action cannot be undone.
          </p>
          {cancelError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{cancelError}</span>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
