import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, User, Warehouse } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  ErrorState,
  LoadingState,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui';
import {
  ShippingSnapshotCard,
  StatusHistoryCard,
} from '../../components/orders/OrderSummaryPanels';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import {
  getAdminOrderById,
  updateAdminOrderStatus,
} from '../../services/adminOrderService';
import { parseApiError } from '../../utils/errorUtils';
import {
  formatCurrency,
  formatDateTime,
  getAllowedOrderTransitions,
  getOrderStatusBadgeVariant,
} from '../../utils/formatters';

function getTransitionImpactNote(nextStatus) {
  if (nextStatus === 'SHIPPED') {
    return 'Shipping this order deducts reserved units from physical quantity on hand and logs SHIPMENT inventory movements.';
  }
  if (nextStatus === 'CANCELLED') {
    return 'Cancelling this order releases reserved units back to available stock and logs RELEASE inventory movements.';
  }
  return `Order status will transition to ${nextStatus} and be appended to the status history.`;
}

export function AdminOrderDetailsPage() {
  const { orderId } = useParams();
  const { notify } = useToast();

  const [targetStatus, setTargetStatus] = useState(null);
  const [transitionError, setTransitionError] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchOrder = useCallback(() => getAdminOrderById(orderId), [orderId]);

  const {
    data: order,
    loading,
    error,
    reload: loadOrder,
    setData: setOrder,
  } = useAsyncResource(fetchOrder, {
    errorFallback: 'Failed to load order details.',
  });

  useDocumentTitle(order ? `Order #${order.id} · Admin` : 'Order Details · Admin');

  const handleConfirmTransition = async () => {
    if (!order || !targetStatus) return;
    setUpdating(true);
    setTransitionError('');
    try {
      const updated = await updateAdminOrderStatus(order.id, targetStatus);
      setOrder(updated);
      setTargetStatus(null);
      notify({
        variant: 'success',
        title: 'Status updated',
        description: `Order #${order.id} is now ${updated.status}.`,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update order status.');
      setTransitionError(parsed.message);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <LoadingState label="Loading order details..." />;
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Link>
        <ErrorState message={error || 'Order not found.'} onRetry={loadOrder} />
      </div>
    );
  }

  const allowedTransitions = getAllowedOrderTransitions(order.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Order #${order.id}`}
        description={`Placed on ${formatDateTime(order.orderDate)}`}
        actions={
          <Link
            to="/admin/orders"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            All Orders
          </Link>
        }
      />

      {/* Top Metrics & Status Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Customer</p>
            <div className="mt-1.5 flex items-center gap-2">
              <User className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{order.userName}</p>
                <p className="text-xs text-slate-500">User ID #{order.userId}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Amount</p>
            <p className="mt-2 text-lg font-semibold text-slate-900">
              {formatCurrency(order.totalAmount)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Current Status</p>
            <div className="mt-2">
              <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                {order.status}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Status Transitions</p>
            {allowedTransitions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Terminal status — no transitions allowed.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {allowedTransitions.map((nextStatus) => (
                  <Button
                    key={nextStatus}
                    type="button"
                    size="sm"
                    variant={nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
                    onClick={() => {
                      setTransitionError('');
                      setTargetStatus(nextStatus);
                    }}
                  >
                    Mark {nextStatus}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Items Snapshot, Shipping Snapshot & Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Purchased Products &amp; Price Snapshots ({order.items?.length ?? 0})</CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product Snapshot</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead className="text-right">Inventory</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(order.items || []).map((item, idx) => (
                <TableRow key={`${item.productId}-${idx}`}>
                  <TableCell>
                    <p className="font-medium text-slate-900">{item.productName}</p>
                    <p className="text-xs text-slate-500">Product #{item.productId}</p>
                  </TableCell>
                  <TableCell>{formatCurrency(item.price)}</TableCell>
                  <TableCell>{item.quantity}</TableCell>
                  <TableCell className="font-medium text-slate-900">
                    {formatCurrency(item.subtotal)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      to={`/admin/inventory/${item.productId}`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Warehouse className="h-3.5 w-3.5" />
                      Inspect
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 text-sm font-semibold text-slate-900">
            <span>Order Total</span>
            <span>{formatCurrency(order.totalAmount)}</span>
          </div>
        </Card>

        <div className="space-y-6">
          <ShippingSnapshotCard order={order} />
          <StatusHistoryCard history={order.statusHistory} />
        </div>
      </div>

      {/* Confirm Status Update Dialog */}
      <Dialog
        open={Boolean(targetStatus)}
        onClose={() => !updating && setTargetStatus(null)}
        title={`Confirm Status Change (${order.status} → ${targetStatus || ''})`}
        description={`Order #${order.id}`}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTargetStatus(null)}
              disabled={updating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={targetStatus === 'CANCELLED' ? 'danger' : 'primary'}
              loading={updating}
              onClick={handleConfirmTransition}
            >
              Confirm {targetStatus}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-xs text-slate-600">
            {getTransitionImpactNote(targetStatus)}
          </p>
          {transitionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{transitionError}</span>
            </div>
          )}
        </div>
      </Dialog>
    </div>
  );
}
