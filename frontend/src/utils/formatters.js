const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return '—';
  }
  return currencyFormatter.format(value);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function getStockBadgeInfo(stock) {
  if (typeof stock !== 'number' || stock <= 0) {
    return { label: 'Out of stock', variant: 'danger', inStock: false };
  }
  if (stock <= 5) {
    return { label: `Low stock (${stock})`, variant: 'warning', inStock: true };
  }
  return { label: `In stock (${stock})`, variant: 'success', inStock: true };
}

export function getOrderStatusBadgeVariant(status) {
  switch (status) {
    case 'PENDING':
      return 'warning';
    case 'CONFIRMED':
      return 'info';
    case 'SHIPPED':
      return 'info';
    case 'DELIVERED':
      return 'success';
    case 'CANCELLED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function canCancelOrder(status) {
  return status === 'PENDING' || status === 'CONFIRMED';
}

const ORDER_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function getAllowedOrderTransitions(status) {
  return ORDER_TRANSITIONS[status] || [];
}

export function getMovementTypeBadgeVariant(movementType) {
  switch (movementType) {
    case 'RESERVATION':
      return 'warning';
    case 'RELEASE':
      return 'info';
    case 'SHIPMENT':
      return 'success';
    case 'STOCK_ADJUSTMENT':
      return 'neutral';
    default:
      return 'neutral';
  }
}
