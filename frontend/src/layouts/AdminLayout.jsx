import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Store,
  User,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { BrandMark } from '../assets/BrandMark';
import { Breadcrumbs } from '../components/navigation/Breadcrumbs';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { cn } from '../utils/cn';

const adminNavItems = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/inventory', label: 'Inventory', icon: Warehouse },
  { to: '/admin/users', label: 'Users', icon: Users },
];

export function AdminLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const headerMenusRef = useRef(null);

  const { user, role, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!mobileMenuOpen && !profileMenuOpen && !notificationsOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    const handleClickOutside = (event) => {
      if (
        (profileMenuOpen || notificationsOpen) &&
        headerMenusRef.current &&
        !headerMenusRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [mobileMenuOpen, profileMenuOpen, notificationsOpen]);

  const handleLogout = () => {
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
    setMobileMenuOpen(false);
    logout();
    notify({
      variant: 'info',
      title: 'Signed out',
      description: 'You have been signed out of the admin workspace.',
    });
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (onNavigate) => (
    <nav aria-label="Admin navigation" className="flex-1 space-y-1 px-3 py-4">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        Operations
      </p>
      {adminNavItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}

      <div className="mt-4 border-t border-slate-200 pt-4">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Storefront
        </p>
        <Link
          to="/products"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Customer Storefront</span>
        </Link>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link to="/admin/dashboard" className="focus:outline-none">
            <BrandMark />
          </Link>
          <Badge variant="neutral">Admin</Badge>
        </div>

        {renderNavLinks()}

        <div className="border-t border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-700">Authenticated Session</p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">
            {user?.email || 'No active session'}
          </p>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            <div className="border-t border-slate-200 p-4 space-y-2.5">
              <div>
                <p className="truncate text-xs font-medium text-slate-900">
                  {user?.email || 'Session'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Role: {role || 'ADMIN'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="lg:hidden">
              <BrandMark compact />
            </div>
            <div className="hidden sm:block">
              <Breadcrumbs homePath="/admin/dashboard" homeLabel="Admin Dashboard" />
            </div>
          </div>

          <div ref={headerMenusRef} className="flex items-center gap-2">
            {/* Notification Placeholder (no notification API exists in backend) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <Bell className="h-4 w-4" />
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-900">Notifications</p>
                    <Badge variant="neutral">Placeholder</Badge>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    No notification endpoint exists in the backend. This panel is reserved for future alerts.
                  </p>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <User className="h-4 w-4" />
                </span>
                <span className="hidden text-xs sm:block">
                  <span className="block max-w-[140px] truncate font-medium text-slate-900">
                    {user?.email || 'Session'}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {role || 'ADMIN'}
                  </span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                  <div className="border-b border-slate-100 px-3.5 py-2">
                    <p className="truncate text-xs font-medium text-slate-900">
                      {user?.email}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Role: {role || 'Verified Admin'}
                    </p>
                  </div>
                  <Link
                    to="/products"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Store className="h-3.5 w-3.5 text-slate-500" />
                    Switch to Storefront
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Breadcrumbs */}
        <div className="border-b border-slate-200 bg-white px-4 py-2 sm:hidden">
          <Breadcrumbs homePath="/admin/dashboard" homeLabel="Admin Dashboard" />
        </div>

        {/* Main Content */}
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>

        {/* Admin Footer */}
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p>CommerceOps Admin · Order &amp; Inventory Management System</p>
            <div className="flex items-center gap-4">
              <Link to="/admin/dashboard" className="hover:text-slate-900">
                Dashboard
              </Link>
              <Link to="/admin/orders" className="hover:text-slate-900">
                Orders
              </Link>
              <Link to="/products" className="hover:text-slate-900">
                Storefront
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
