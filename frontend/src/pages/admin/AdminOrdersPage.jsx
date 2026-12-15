import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Eye, ShoppingBag } from 'lucide-react';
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
import {
  getAllAdminOrders,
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
    return 'Transitioning to SHIPPED will deduct reserved stock from quantity on hand and record SHIPMENT inventory movements.';
  }
  if (nextStatus === 'CANCELLED') {
    return 'Transitioning to CANCELLED will release reserved stock back to available inventory and record RELEASE movements.';
  }
  return `Order status will transition to ${nextStatus} and be recorded in status history.`;
}

const VALID_STATUS_FILTERS = new Set([
  'ALL',
  'PENDING',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);

export function AdminOrdersPage() {
  useDocumentTitle('Orders · Admin');

  const { notify } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawStatus = searchParams.get('status') || 'ALL';
  const statusFilter = VALID_STATUS_FILTERS.has(rawStatus) ? rawStatus : 'ALL';

  const handleStatusFilterChange = (nextStatus) => {
    const nextParams = new URLSearchParams(searchParams);
    if (!nextStatus || nextStatus === 'ALL') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', nextStatus);
    }
    setSearchParams(nextParams, { replace: true });
  };

  // Status update confirmation modal
  const [pendingTransition, setPendingTransition] = useState(null); // { order, nextStatus }
  const [transitionError, setTransitionError] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    const data = await getAllAdminOrders();
    return Array.isArray(data)
      ? [...data].sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
      : [];
  }, []);

  const {
    data: ordersData,
    loading,
    error,
    reload: loadOrders,
  } = useAsyncResource(fetchOrders, {
    initialData: [],
    errorFallback: 'Failed to load orders.',
  });

  const orders = ordersData || [];

  const filteredOrders =
    statusFilter === 'ALL'
      ? orders
      : orders.filter((order) => order.status === statusFilter);

  const openTransitionDialog = (order, nextStatus) => {
    setPendingTransition({ order, nextStatus });
    setTransitionError('');
  };

  const handleConfirmTransition = async () => {
    if (!pendingTransition) return;
    const { order, nextStatus } = pendingTransition;
    setUpdating(true);
    setTransitionError('');
    try {
      await updateAdminOrderStatus(order.id, nextStatus);
      notify({
        variant: 'success',
        title: 'Order status updated',
        description: `Order #${order.id} transitioned from ${order.status} to ${nextStatus}.`,
      });
      setPendingTransition(null);
      await loadOrders();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update order status.');
      setTransitionError(parsed.message);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Review all customer orders, inspect shipping snapshots, and manage status transitions."
      />

      <Card>
        <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>All Orders ({filteredOrders.length})</CardTitle>
          <Select
            aria-label="Filter order status"
            className="sm:w-48"
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="SHIPPED">SHIPPED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="CANCELLED">CANCELLED</option>
          </Select>
        </CardHeader>

        {loading ? (
          <CardContent>
            <TableSkeleton rows={6} columns={7} label="Loading orders..." />
          </CardContent>
        ) : error ? (
          <CardContent>
            <ErrorState message={error} onRetry={loadOrders} />
          </CardContent>
        ) : filteredOrders.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={ShoppingBag}
              title="No orders found"
              description={
                statusFilter === 'ALL'
                  ? 'Customer orders will appear here once placed.'
                  : `No orders currently have status ${statusFilter}.`
              }
            />
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Order Date</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredOrders.map((order) => {
                const transitions = getAllowedOrderTransitions(order.status);
                const itemCount = order.items?.length ?? 0;

                return (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-xs font-semibold text-slate-900">
                      #{order.id}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-slate-900">{order.userName}</p>
                      <p className="text-xs text-slate-500">User #{order.userId}</p>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {formatDateTime(order.orderDate)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">
                      {formatCurrency(order.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getOrderStatusBadgeVariant(order.status)}>
                        {order.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/orders/${order.id}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Link>
                        {transitions.map((nextStatus) => (
                          <Button
                            key={nextStatus}
                            type="button"
                            size="sm"
                            variant={nextStatus === 'CANCELLED' ? 'danger' : 'outline'}
                            onClick={() => openTransitionDialog(order, nextStatus)}
                          >
                            {nextStatus}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Status Transition Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingTransition)}
        onClose={() => !updating && setPendingTransition(null)}
        title={`Update Order #${pendingTransition?.order.id ?? ''} Status`}
        description="Confirm this order state transition."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingTransition(null)}
              disabled={updating}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={pendingTransition?.nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
              loading={updating}
              onClick={handleConfirmTransition}
            >
              Confirm {pendingTransition?.nextStatus}
            </Button>
          </>
        }
      >
        {pendingTransition && (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-center gap-2">
              <Badge variant={getOrderStatusBadgeVariant(pendingTransition.order.status)}>
                {pendingTransition.order.status}
              </Badge>
              <span className="text-slate-400">→</span>
              <Badge variant={getOrderStatusBadgeVariant(pendingTransition.nextStatus)}>
                {pendingTransition.nextStatus}
              </Badge>
            </div>
            <p className="text-xs text-slate-600">
              {getTransitionImpactNote(pendingTransition.nextStatus)}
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
        )}
      </Dialog>
    </div>
  );
}
