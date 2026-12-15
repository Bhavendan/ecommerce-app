import { useCallback } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ClipboardList, Package } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  ErrorState,
  LoadingState,
  PageHeader,
} from '../../components/ui';
import {
  OrderItemsPanel,
  ShippingSnapshotCard,
  StatusHistoryCard,
} from '../../components/orders/OrderSummaryPanels';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { getOrderById } from '../../services/orderService';
import {
  formatDateTime,
  getOrderStatusBadgeVariant,
} from '../../utils/formatters';

export function OrderConfirmationPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const initialOrder = location.state?.order || null;

  const fetchOrderCallback = useCallback(() => getOrderById(orderId), [orderId]);

  const {
    data: fetchedOrder,
    loading,
    error,
    reload: fetchOrder,
  } = useAsyncResource(fetchOrderCallback, {
    enabled: !initialOrder,
    initialData: initialOrder,
    errorFallback: 'Unable to load order confirmation.',
  });

  const order = initialOrder || fetchedOrder;

  useDocumentTitle(order ? `Order #${order.id} Confirmed` : 'Order Confirmation');

  if (loading) {
    return <LoadingState label="Loading order confirmation..." />;
  }

  if (error || !order) {
    return <ErrorState message={error || 'Order not found.'} onRetry={fetchOrder} />;
  }

  return (
    <div className="space-y-6">
      <Card className="border-emerald-200 bg-emerald-50/60">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Order Confirmed
              </p>
              <h1 className="mt-0.5 text-xl font-semibold text-slate-900">
                Order #{order.id} has been placed
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Placed on {formatDateTime(order.orderDate)} · Inventory reserved.
              </p>
            </div>
          </div>

          <Badge variant={getOrderStatusBadgeVariant(order.status)}>
            {order.status}
          </Badge>
        </CardContent>
      </Card>

      <PageHeader
        title={`Order #${order.id} Summary`}
        description="Snapshot of purchased items, prices, and shipping details."
        actions={
          <>
            <Link
              to={`/orders/${order.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ClipboardList className="h-4 w-4" />
              View Order Details
            </Link>
            <Link
              to="/products"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Package className="h-4 w-4" />
              Continue Shopping
              <ArrowRight className="h-4 w-4" />
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <OrderItemsPanel items={order.items} totalAmount={order.totalAmount} />
        </div>
        <div className="space-y-6">
          <ShippingSnapshotCard order={order} />
          <StatusHistoryCard history={order.statusHistory} />
        </div>
      </div>
    </div>
  );
}
