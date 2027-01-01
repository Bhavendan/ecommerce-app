import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  DollarSign,
  FolderTree,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
  Warehouse,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  PageHeader,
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
import { getAllAdminOrders } from '../../services/adminOrderService';
import { getCategories } from '../../services/categoryService';
import { getDashboardSummary } from '../../services/dashboardService';
import {
  formatCurrency,
  formatDateTime,
  getOrderStatusBadgeVariant,
} from '../../utils/formatters';

const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
];

const STATUS_BAR_CLASSES = {
  PENDING: 'bg-amber-500',
  CONFIRMED: 'bg-sky-500',
  SHIPPED: 'bg-blue-600',
  DELIVERED: 'bg-emerald-600',
  CANCELLED: 'bg-rose-500',
};

const SECTION_SHORTCUTS = [
  {
    label: 'Orders',
    description: 'Process & track fulfillment',
    to: '/admin/orders',
    icon: ShoppingBag,
  },
  {
    label: 'Products',
    description: 'Manage catalog & pricing',
    to: '/admin/products',
    icon: Package,
  },
  {
    label: 'Categories',
    description: 'Organize product groups',
    to: '/admin/categories',
    icon: FolderTree,
  },
  {
    label: 'Inventory',
    description: 'Adjust stock & movements',
    to: '/admin/inventory',
    icon: Warehouse,
  },
  {
    label: 'Users',
    description: 'View & manage accounts',
    to: '/admin/users',
    icon: Users,
  },
];

export function AdminDashboardPage() {
  useDocumentTitle('Admin Dashboard');

  const fetchDashboard = useCallback(async () => {
    const [summary, ordersData, categoriesData] = await Promise.all([
      getDashboardSummary(),
      getAllAdminOrders(),
      getCategories(),
    ]);

    return {
      summary: summary || null,
      orders: Array.isArray(ordersData) ? ordersData : [],
      totalCategories: Array.isArray(categoriesData)
        ? categoriesData.length
        : null,
      fetchedAt: new Date().toISOString(),
    };
  }, []);

  const { data, loading, error, reload: loadDashboard } = useAsyncResource(
    fetchDashboard,
    { errorFallback: 'Failed to load dashboard overview.' }
  );

  const isInitialLoading = loading && !data;
  const isRefreshing = loading && Boolean(data);

  const summary = data?.summary || null;
  const orders = data?.orders || [];
  const totalProducts = summary?.totalProducts ?? null;
  const totalCustomers = summary?.totalCustomers ?? null;
  const lowStockProducts = summary?.lowStockProducts ?? null;
  const lowStockThreshold = summary?.lowStockThreshold ?? 5;
  const totalCategories = data?.totalCategories ?? null;

  const totalOrders = summary?.totalOrders ?? orders.length;
  const recentOrders = [...orders]
    .sort((a, b) => {
      const dateDiff =
        new Date(b.orderDate || 0).getTime() - new Date(a.orderDate || 0).getTime();
      if (!Number.isNaN(dateDiff) && dateDiff !== 0) {
        return dateDiff;
      }
      return (b.id ?? 0) - (a.id ?? 0);
    })
    .slice(0, 5);

  const statusCounts = ORDER_STATUSES.reduce((acc, status) => {
    acc[status] = orders.filter((o) => o.status === status).length;
    return acc;
  }, {});

  const openOrdersCount =
    (statusCounts.PENDING || 0) +
    (statusCounts.CONFIRMED || 0) +
    (statusCounts.SHIPPED || 0);

  const nonCancelledRevenue =
    summary?.totalRevenue != null
      ? Number(summary.totalRevenue)
      : orders.reduce((sum, order) => {
          if (order.status === 'CANCELLED') return sum;
          return sum + (typeof order.totalAmount === 'number' ? order.totalAmount : 0);
        }, 0);

  const kpis = [
    {
      label: 'Total Orders',
      value: totalOrders,
      subtitle: 'Across all statuses',
      icon: ShoppingBag,
      to: '/admin/orders',
      linkLabel: 'Manage orders',
    },
    {
      label: 'Total Products',
      value: totalProducts ?? '—',
      subtitle: 'Catalog listings',
      icon: Package,
      to: '/admin/products',
      linkLabel: 'View catalog',
    },
    {
      label: 'Total Customers',
      value: totalCustomers ?? '—',
      subtitle: 'Registered buyer accounts',
      icon: Users,
      to: '/admin/users',
      linkLabel: 'Manage users',
    },
    {
      label: 'Total Revenue',
      value: formatCurrency(nonCancelledRevenue),
      subtitle: 'Excluding cancelled orders',
      icon: DollarSign,
      to: '/admin/orders',
      linkLabel: 'Order history',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Operational metrics derived strictly from verified backend endpoints."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {data?.fetchedAt && (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Updated {formatDateTime(data.fetchedAt)}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadDashboard}
              disabled={loading}
              aria-busy={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
        }
      />

      {error && !data ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {error && data && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>
                  Refresh failed: {error}. Showing previously loaded dashboard data.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={loadDashboard}
                disabled={loading}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Quick Section Navigation */}
          <nav
            aria-label="Dashboard sections"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            {SECTION_SHORTCUTS.map((section) => {
              const Icon = section.icon;
              return (
                <Link
                  key={section.to}
                  to={section.to}
                  className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-slate-900 group-hover:text-white">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {section.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {section.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Verified KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} className="flex flex-col justify-between">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        {item.label}
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    {isInitialLoading ? (
                      <div
                        role="status"
                        aria-label={`Loading ${item.label}`}
                        className="mt-3 space-y-2"
                      >
                        <div className="h-7 w-20 animate-pulse rounded bg-slate-200" />
                        <div className="h-3.5 w-32 animate-pulse rounded bg-slate-100" />
                      </div>
                    ) : (
                      <>
                        <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
                          {item.value}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">{item.subtitle}</span>
                          <Link
                            to={item.to}
                            className="inline-flex shrink-0 items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
                          >
                            {item.linkLabel}
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Orders by Status */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle>Orders by Status</CardTitle>
                    <CardDescription>
                      Distribution across {totalOrders} total order(s).
                    </CardDescription>
                  </div>
                  <Link
                    to="/admin/orders"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    All orders
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {isInitialLoading ? (
                  <TableSkeleton rows={5} columns={2} label="Loading status breakdown..." />
                ) : totalOrders === 0 ? (
                  <EmptyState
                    icon={ShoppingBag}
                    title="No order breakdown yet"
                    description="Status counts will appear once customers place orders."
                    className="border-0 px-2 py-6"
                  />
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          Active Pipeline
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">
                          {openOrdersCount} open
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-slate-500">
                          Non-Cancelled Value
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">
                          {formatCurrency(nonCancelledRevenue)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {ORDER_STATUSES.map((status) => {
                        const count = statusCounts[status] || 0;
                        const pct =
                          totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0;
                        return (
                          <Link
                            key={status}
                            to={`/admin/orders?status=${status}`}
                            className="block space-y-1.5 rounded-lg p-1.5 -mx-1.5 transition-colors hover:bg-slate-50"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <Badge variant={getOrderStatusBadgeVariant(status)}>
                                {status}
                              </Badge>
                              <span className="font-medium text-slate-700">
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div
                              className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                              aria-hidden="true"
                            >
                              <div
                                className={`h-full rounded-full transition-all ${
                                  STATUS_BAR_CLASSES[status] || 'bg-slate-700'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Inventory & Low-Stock Summary Card */}
            <Card className="lg:col-span-2">
              <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Inventory Overview &amp; Low-Stock Products</CardTitle>
                  <CardDescription>
                    Server-side inventory summary from{' '}
                    <code className="font-mono">GET /api/admin/dashboard/summary</code>
                  </CardDescription>
                </div>
                {!isInitialLoading && summary && (
                  <Badge variant={lowStockProducts > 0 ? 'warning' : 'success'}>
                    {lowStockProducts > 0 ? 'Low-Stock Alert' : 'Stock Healthy'}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {isInitialLoading ? (
                  <TableSkeleton rows={2} columns={2} label="Loading inventory summary..." />
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Low-Stock Products
                      </p>
                      <p className="mt-1.5 text-2xl font-semibold text-slate-900">
                        {lowStockProducts ?? '—'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Available stock ≤ {lowStockThreshold} unit
                        {lowStockThreshold === 1 ? '' : 's'}
                      </p>
                      <Link
                        to="/admin/inventory?lowStock=true"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        Inspect low-stock items
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Catalog Categories
                      </p>
                      <p className="mt-1.5 text-2xl font-semibold text-slate-900">
                        {totalCategories ?? '—'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Across {totalProducts ?? 0} total catalog product(s)
                      </p>
                      <Link
                        to="/admin/categories"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        Manage categories
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    View full per-product warehouse stock, reserved units, and audit
                    movements across your catalog.
                  </span>
                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <Link
                      to="/admin/products"
                      className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
                    >
                      <Package className="h-3.5 w-3.5" aria-hidden="true" />
                      Browse Products
                    </Link>
                    <Link
                      to="/admin/inventory"
                      className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700"
                    >
                      <Warehouse className="h-3.5 w-3.5" aria-hidden="true" />
                      View All Inventory
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Recent Orders */}
          <Card>
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Recent Orders</CardTitle>
                <CardDescription>
                  Latest {recentOrders.length > 0 ? recentOrders.length : 5} order(s) ordered
                  by date from <code className="font-mono">GET /api/admin/orders</code>
                </CardDescription>
              </div>
              <Link
                to="/admin/orders"
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                View all orders
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </CardHeader>

            {isInitialLoading ? (
              <CardContent>
                <TableSkeleton rows={5} columns={5} label="Loading recent orders..." />
              </CardContent>
            ) : recentOrders.length === 0 ? (
              <CardContent>
                <EmptyState
                  icon={ShoppingBag}
                  title="No orders yet"
                  description="Recent customer orders will appear here once placed."
                  action={
                    <Link
                      to="/admin/products"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      View Product Catalog
                    </Link>
                  }
                />
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-3 sm:px-4">Order ID</TableHead>
                    <TableHead className="px-3 sm:px-4">Customer</TableHead>
                    <TableHead className="hidden md:table-cell">Date</TableHead>
                    <TableHead className="px-3 sm:px-4">Total</TableHead>
                    <TableHead className="px-3 sm:px-4">Status</TableHead>
                    <TableHead className="px-3 text-right sm:px-4">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.map((order) => {
                    const itemCount = Array.isArray(order.items) ? order.items.length : null;
                    return (
                      <TableRow key={order.id}>
                        <TableCell className="px-3 font-mono text-xs font-semibold text-slate-900 sm:px-4">
                          #{order.id}
                        </TableCell>
                        <TableCell className="px-3 sm:px-4">
                          <span className="block font-medium text-slate-900">
                            {order.userName || 'Customer'}
                          </span>
                          {itemCount !== null && (
                            <span className="text-xs text-slate-500">
                              {itemCount} line item{itemCount === 1 ? '' : 's'}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden text-xs text-slate-600 md:table-cell">
                          {formatDateTime(order.orderDate)}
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
                          <Link
                            to={`/admin/orders/${order.id}`}
                            aria-label={`Open order #${order.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                          >
                            Open
                            <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
