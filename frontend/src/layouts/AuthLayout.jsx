import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '../assets/BrandMark';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-3.5 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      <header className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link to="/products" className="rounded-lg focus-visible:outline-none">
          <BrandMark />
        </Link>
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to store
        </Link>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto my-8 w-full max-w-md">
        <Outlet />
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-xs text-slate-500">
        CommerceOps · Enterprise Order &amp; Inventory Platform
      </footer>
    </div>
  );
}
