import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Lock, LogOut, ShieldAlert } from 'lucide-react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, LoadingState } from '../ui';
import { useAuth } from '../../hooks/useAuth';

export function GuestOnlyRoute({ children }) {
  const { isAuthenticated, isAdmin, roleVerified, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingState label="Checking session..." />;
  }

  if (isAuthenticated) {
    const target = roleVerified && isAdmin ? '/admin/dashboard' : '/products';
    return <Navigate to={target} replace />;
  }

  return children || <Outlet />;
}

export function CustomerRoute({ children }) {
  const { isAuthenticated, isAdmin, roleVerified, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingState label="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roleVerified && isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return children || <Outlet />;
}

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, roleVerified, user, isLoading, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingState label="Verifying administrator access..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!roleVerified || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
        <Card className="w-full max-w-lg" role="alert">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                {roleVerified ? (
                  <Lock className="h-5 w-5" />
                ) : (
                  <ShieldAlert className="h-5 w-5" />
                )}
              </span>
              <div>
                <CardTitle className="text-base">
                  {roleVerified
                    ? 'Administrator Access Required'
                    : 'Admin Role Verification Unavailable'}
                </CardTitle>
                <CardDescription>
                  Signed in as {user?.email}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600">
            {roleVerified ? (
              <p>
                Your account does not have the <code className="rounded bg-slate-100 px-1 py-0.5 text-xs font-medium text-slate-900">ADMIN</code> role required to access this workspace.
              </p>
            ) : (
              <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                <p className="font-semibold">
                  Blocked by security policy (unverified role claim)
                </p>
                <p>
                  Your current session token does not contain a verified{' '}
                  <code className="font-mono">role</code> claim, and no customer self-profile
                  endpoint exists to verify permissions independently.
                </p>
                <p>
                  Admin pages remain blocked unless a signed token with a verified{' '}
                  <code className="font-mono">ADMIN</code> role claim is present.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to="/products"
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Go to Storefront
              </Link>
              <Button
                type="button"
                variant="outline"
                onClick={() => logout()}
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return children || <Outlet />;
}
