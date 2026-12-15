import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Eye,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { cancelOrder, getUserOrders } from '../../services/orderService';
import { parseApiError } from '../../utils/errorUtils';
import { cn } from '../../utils/cn';
import {
  canCancelOrder,
  formatCurrency,
  formatDateTime,
  getOrderStatusBadgeVariant,
} from '../../utils/formatters';

function getItemsSummary(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return '0 items';
  }
  const firstName = items[0]?.productName || `Product #${items[0]?.productId}`;
  if (items.length === 1) {
    return `${firstName} (${items[0]?.quantity ?? 1}×)`;
  }
  return `${firstName} + ${items.length - 1} more`;
}

export function OrdersPage() {
  useDocumentTitle('My Orders');

  const { notify } = useToast();

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [statusNotice, setStatusNotice] = useState('');
  const [cancellingOrder, setCancellingOrder] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchOrders = useCallback(async () => {
    const data = await getUserOrders();
    return Array.isArray(data)
      ? [...data].sort((a, b) => {
          const dateDiff =
            new Date(b.orderDate || 0).getTime() -
            new Date(a.orderDate || 0).getTime();
          if (!Number.isNaN(dateDiff) && dateDiff !== 0) {
            return dateDiff;
          }
          return (b.id ?? 0) - (a.id ?? 0);
        })
      : [];
  }, []);

  const {
    data: ordersData,
    loading,
    error,
    reload: loadOrders,
  } = useAsyncResource(fetchOrders, {
    errorFallback: 'Failed to load your orders.',
  });

  const isInitialLoading = loading && !ordersData;
  const orders = ordersData || [];

  const filteredOrders =
    statusFilter === 'ALL'
      ? orders
      : orders.filter((order) => order.status === statusFilter);

  const openOrdersCount = orders.filter((o) =>
    ['PENDING', 'CONFIRMED', 'SHIPPED'].includes(o.status)
  ).length;
  const deliveredOrdersCount = orders.filter(
    (o) => o.status === 'DELIVERED'
  ).length;
  const nonCancelledSpent = orders.reduce((sum, order) => {
    if (order.status === 'CANCELLED') return sum;
    return sum + (typeof order.totalAmount === 'number' ? order.totalAmount : 0);
  }, 0);

  const openCancelDialog = (order) => {
    setCancellingOrder(order);
    setCancelError('');
  };

  const handleConfirmCancel = async () => {
    if (!cancellingOrder) return;
    setCancelling(true);
    setCancelError('');
    setStatusNotice('');
    try {
      await cancelOrder(cancellingOrder.id);
      const message = `Order #${cancellingOrder.id} was cancelled and reserved inventory was released.`;
      setStatusNotice(message);
      notify({
        variant: 'success',
        title: 'Order cancelled',
        description: message,
      });
      setCancellingOrder(null);
      await loadOrders();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to cancel order.');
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Orders"
        description="Track order status, inspect item snapshots, and cancel eligible orders."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadOrders}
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
              to="/products"
              className="inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Browse Products
            </Link>
          </div>
        }
      />

      {statusNotice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
            <span>{statusNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice('')}
            className="font-medium text-emerald-800 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {!isInitialLoading && !error && orders.length > 0 && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Total Orders</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {orders.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">In Progress</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {openOrdersCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">Delivered</p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {deliveredOrdersCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-slate-500">
                Active Order Total
              </p>
              <p className="mt-1.5 text-xl font-semibold text-slate-900">
                {formatCurrency(nonCancelledSpent)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Order History</CardTitle>
            {!isInitialLoading && !error && (
              <p className="mt-0.5 text-xs text-slate-500">
                Showing {filteredOrders.length} of {orders.length} order(s)
              </p>
            )}
          </div>
          {!isInitialLoading && !error && orders.length > 0 && (
            <Select
              aria-label="Filter orders by status"
              className="sm:w-48"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
            </Select>
          )}
        </CardHeader>

        {isInitialLoading ? (
          <CardContent>
            <TableSkeleton rows={5} columns={6} label="Loading your orders..." />
          </CardContent>
        ) : error ? (
          <CardContent>
            <ErrorState message={error} onRetry={loadOrders} />
          </CardContent>
        ) : orders.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={ClipboardList}
              title="No orders yet"
              description="Orders you place through checkout will appear here."
              action={
                <Link
                  to="/products"
                  className="inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Browse Products
                </Link>
              }
            />
          </CardContent>
        ) : filteredOrders.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={ClipboardList}
              title={`No ${statusFilter.toLowerCase()} orders`}
              description={`You have no orders currently in ${statusFilter} status.`}
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setStatusFilter('ALL')}
                >
                  Show all orders
                </Button>
              }
            />
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-3 sm:px-4">Order ID</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                <TableHead className="px-3 sm:px-4">Items</TableHead>
                <TableHead className="px-3 sm:px-4">Total</TableHead>
                <TableHead className="px-3 sm:px-4">Status</TableHead>
                <TableHead className="px-3 text-right sm:px-4">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => {
                const eligibleForCancel = canCancelOrder(order.status);
                const itemCount = order.items?.length ?? 0;

                return (
                  <TableRow key={order.id}>
                    <TableCell className="px-3 font-mono text-xs font-semibold text-slate-900 sm:px-4">
                      #{order.id}
                    </TableCell>
                    <TableCell className="hidden text-xs text-slate-600 md:table-cell">
                      {formatDateTime(order.orderDate)}
                    </TableCell>
                    <TableCell className="px-3 text-xs text-slate-600 sm:px-4">
                      <span className="block font-medium text-slate-800">
                        {getItemsSummary(order.items)}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {itemCount} line {itemCount === 1 ? 'item' : 'items'}
                      </span>
                    </TableCell>
                    <TableCell className="px-3 font-medium text-slate-900 sm:px-4">
                      {formatCurrency(order.totalAmount)}
                    </TableCell>
                    <TableCell className="px-3 sm:px-4">
                      <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                        {order.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-3 text-right sm:px-4">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <Link
                          to={`/orders/${order.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Link>
                        {eligibleForCancel && (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => openCancelDialog(order)}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancel
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Cancel Order Confirmation Dialog */}
      <Dialog
        open={Boolean(cancellingOrder)}
        onClose={() => !cancelling && setCancellingOrder(null)}
        title={`Cancel Order #${cancellingOrder?.id ?? ''}`}
        description="Cancelling releases all inventory reservations held for this order."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancellingOrder(null)}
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
        {cancellingOrder && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  Order #{cancellingOrder.id}
                </span>
                <Badge variant={getOrderStatusBadgeVariant(cancellingOrder.status)}>
                  {cancellingOrder.status}
                </Badge>
              </div>
              <p className="mt-1.5 text-slate-600">
                Total: <strong className="text-slate-900">{formatCurrency(cancellingOrder.totalAmount)}</strong>{' '}
                · {cancellingOrder.items?.length ?? 0} line item(s)
              </p>
            </div>
            <p className="text-xs text-slate-600">
              Only <code className="font-mono">PENDING</code> and{' '}
              <code className="font-mono">CONFIRMED</code> orders can be cancelled. Once
              cancelled, this order cannot be restored.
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
        )}
      </Dialog>
    </div>
  );
}
