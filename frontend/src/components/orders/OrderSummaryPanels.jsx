import { Link } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui';
import {
  formatCurrency,
  formatDateTime,
  getOrderStatusBadgeVariant,
} from '../../utils/formatters';

export function OrderItemsPanel({ items = [], totalAmount }) {
  const totalUnits = items.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Purchased Items ({items.length})</CardTitle>
          <span className="text-xs text-slate-500">
            Purchase-time prices preserved
          </span>
        </div>
      </CardHeader>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead>Purchase Price</TableHead>
            <TableHead>Quantity</TableHead>
            <TableHead className="text-right">Subtotal</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, idx) => (
            <TableRow key={`${item.productId}-${idx}`}>
              <TableCell>
                <Link
                  to={`/products/${item.productId}`}
                  className="font-medium text-slate-900 hover:text-blue-600"
                >
                  {item.productName}
                </Link>
                <p className="text-xs text-slate-500">Product #{item.productId}</p>
              </TableCell>
              <TableCell>{formatCurrency(item.price)}</TableCell>
              <TableCell>{item.quantity}</TableCell>
              <TableCell className="text-right font-medium text-slate-900">
                {formatCurrency(item.subtotal)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 text-sm font-semibold text-slate-900">
        <span>Order Total ({totalUnits} unit{totalUnits === 1 ? '' : 's'})</span>
        <span>{formatCurrency(totalAmount)}</span>
      </div>
    </Card>
  );
}

export function ShippingSnapshotCard({ order }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-500" />
          <CardTitle>Shipping Address Snapshot</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-1 text-sm text-slate-700">
        <p className="font-semibold text-slate-900">{order.shippingRecipient}</p>
        <p className="text-xs text-slate-500">{order.shippingPhone}</p>
        <p className="pt-1">{order.shippingAddressLine1}</p>
        {order.shippingAddressLine2 && <p>{order.shippingAddressLine2}</p>}
        <p>
          {order.shippingCity}, {order.shippingState} {order.shippingPostalCode}
        </p>
        <p>{order.shippingCountry}</p>
      </CardContent>
    </Card>
  );
}

export function StatusHistoryCard({ history = [] }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-slate-500" />
          <CardTitle>Status History</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">No status transitions recorded.</p>
        ) : (
          <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-2 before:top-2 before:w-px before:bg-slate-200">
            {history.map((entry, idx) => (
              <li
                key={`${entry.newStatus}-${entry.changedAt}-${idx}`}
                className="relative flex flex-col gap-1.5 pl-6 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
              >
                <span
                  className="absolute left-0.5 top-1.5 h-3 w-3 rounded-full border-2 border-white bg-slate-400 ring-1 ring-slate-200"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {entry.previousStatus ? (
                      <>
                        <Badge variant={getOrderStatusBadgeVariant(entry.previousStatus)}>
                          {entry.previousStatus}
                        </Badge>
                        <span className="text-slate-400">→</span>
                      </>
                    ) : (
                      <span className="text-slate-500">Initial:</span>
                    )}
                    <Badge variant={getOrderStatusBadgeVariant(entry.newStatus)}>
                      {entry.newStatus}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Updated by <span className="font-medium text-slate-700">{entry.changedBy}</span>
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-500">
                  {formatDateTime(entry.changedAt)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
