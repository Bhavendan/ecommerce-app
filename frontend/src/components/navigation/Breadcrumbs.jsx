import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const labelMap = {
  admin: 'Admin',
  dashboard: 'Dashboard',
  products: 'Products',
  categories: 'Categories',
  orders: 'Orders',
  inventory: 'Inventory',
  users: 'Users',
  cart: 'Cart',
  checkout: 'Checkout',
};

export function Breadcrumbs({ homePath = '/admin/dashboard', homeLabel = 'Admin' }) {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  const crumbs = segments.map((segment, index) => {
    const path = '/' + segments.slice(0, index + 1).join('/');
    const label =
      labelMap[segment] ||
      segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' ');
    const isLast = index === segments.length - 1;
    return { path, label, isLast };
  });

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
      <Link
        to={homePath}
        className="inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-slate-900"
      >
        <Home className="h-3.5 w-3.5" />
        <span className="sr-only">{homeLabel}</span>
      </Link>
      {crumbs.map((crumb) => (
        <Fragment key={crumb.path}>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          {crumb.isLast ? (
            <span className="font-medium text-slate-900">{crumb.label}</span>
          ) : (
            <Link
              to={crumb.path}
              className="rounded px-1 py-0.5 hover:text-slate-900"
            >
              {crumb.label}
            </Link>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
