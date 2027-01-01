import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AppRoutes } from '../App';
import apiClient from '../services/apiClient';
import { setStoredToken } from '../utils/authStorage';

function encodeBase64Url(obj) {
  return btoa(JSON.stringify(obj))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createJwt(payload) {
  return `${encodeBase64Url({ alg: 'HS256', typ: 'JWT' })}.${encodeBase64Url(payload)}.sig`;
}

function renderApp(initialPath) {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

describe('Stage 6 Admin Dashboard', () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  it('displays real KPIs from backend endpoints and marks unavailable inventory aggregations honestly', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));

    apiClient.defaults.adapter = async (config) => {
      const { url = '' } = config;
      if (url === '/admin/dashboard/summary') {
        return {
          status: 200,
          data: {
            totalProducts: 14,
            totalOrders: 3,
            totalCustomers: 25,
            totalRevenue: 4900.0,
            lowStockProducts: 2,
            lowStockThreshold: 5,
          },
          headers: {},
          config,
        };
      }
      if (url === '/admin/orders') {
        return {
          status: 200,
          data: [
            {
              id: 1,
              userName: 'Alice',
              orderDate: '2026-12-14T10:00:00',
              totalAmount: 1500,
              status: 'PENDING',
            },
            {
              id: 2,
              userName: 'Bob',
              orderDate: '2026-12-14T11:00:00',
              totalAmount: 2500,
              status: 'SHIPPED',
            },
            {
              id: 3,
              userName: 'Charlie',
              orderDate: '2026-12-14T12:00:00',
              totalAmount: 900,
              status: 'PENDING',
            },
          ],
          headers: {},
          config,
        };
      }
      if (url === '/products') {
        return {
          status: 200,
          data: { content: [{ id: 1, name: 'Keyboard' }], totalElements: 14, totalPages: 14 },
          headers: {},
          config,
        };
      }
      if (url === '/categories') {
        return {
          status: 200,
          data: [
            { id: 1, name: 'Electronics' },
            { id: 2, name: 'Audio' },
            { id: 3, name: 'Office' },
          ],
          headers: {},
          config,
        };
      }
      if (url === '/admin/users') {
        return {
          status: 200,
          data: { content: [{ id: 1 }], totalElements: 27, totalPages: 27 },
          headers: {},
          config,
        };
      }
      throw new Error(`Unhandled URL: ${url}`);
    };

    renderApp('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByText('14')).toBeInTheDocument();
    });

    expect(screen.getAllByText('3').length).toBeGreaterThan(0); // Total Orders & Categories
    expect(screen.getByText('25')).toBeInTheDocument(); // Total Customers
    expect(screen.getByText('2')).toBeInTheDocument(); // Low-Stock Products

    // Status breakdown computed from real orders
    expect(screen.getByText('2 (67%)')).toBeInTheDocument(); // PENDING
    expect(screen.getByText('1 (33%)')).toBeInTheDocument(); // SHIPPED

    // Recent orders table
    expect(screen.getByText('#3')).toBeInTheDocument();
    expect(screen.getByText('Charlie')).toBeInTheDocument();

    // Real derived order summaries, server revenue & section navigation links
    expect(screen.getByText('3 open')).toBeInTheDocument();
    expect(screen.getAllByText(/4,900\.00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/available stock ≤ 5 units/i)).toBeInTheDocument();
    expect(screen.getByText('Low-Stock Alert')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: /dashboard sections/i })
    ).toBeInTheDocument();
  });

  it('refreshes dashboard metrics cleanly and preserves existing data on refresh error', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));

    let phase = 'initial';
    apiClient.defaults.adapter = async (config) => {
      const { url = '' } = config;
      if (phase === 'fail') {
        const err = new Error('Gateway Timeout');
        err.config = config;
        err.response = { status: 504, data: 'Upstream timeout during refresh', headers: {}, config };
        throw err;
      }

      if (url === '/admin/dashboard/summary') {
        return {
          status: 200,
          data: {
            totalProducts: phase === 'initial' ? 5 : 6,
            totalOrders: phase === 'initial' ? 1 : 2,
            totalCustomers: 9,
            totalRevenue: phase === 'initial' ? 1000 : 3200,
            lowStockProducts: 0,
            lowStockThreshold: 5,
          },
          headers: {},
          config,
        };
      }

      if (url === '/admin/orders') {
        return {
          status: 200,
          data:
            phase === 'initial'
              ? [
                  {
                    id: 10,
                    userName: 'Alice',
                    orderDate: '2026-12-14T10:00:00',
                    totalAmount: 1000,
                    status: 'CONFIRMED',
                  },
                ]
              : [
                  {
                    id: 10,
                    userName: 'Alice',
                    orderDate: '2026-12-14T10:00:00',
                    totalAmount: 1000,
                    status: 'DELIVERED',
                  },
                  {
                    id: 11,
                    userName: 'Diana',
                    orderDate: '2026-12-15T10:00:00',
                    totalAmount: 2200,
                    status: 'PENDING',
                  },
                ],
          headers: {},
          config,
        };
      }
      if (url === '/products') {
        return {
          status: 200,
          data: { content: [], totalElements: phase === 'initial' ? 5 : 6, totalPages: 6 },
          headers: {},
          config,
        };
      }
      if (url === '/categories') {
        return { status: 200, data: [{ id: 1, name: 'Audio' }], headers: {}, config };
      }
      if (url === '/admin/users') {
        return {
          status: 200,
          data: { content: [], totalElements: 9, totalPages: 9 },
          headers: {},
          config,
        };
      }
      throw new Error(`Unhandled URL: ${url}`);
    };

    renderApp('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByText('#10')).toBeInTheDocument();
    });
    expect(screen.getByText('5')).toBeInTheDocument();

    // Trigger refresh -> updated stats render
    phase = 'refreshed';
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    await waitFor(() => {
      expect(screen.getByText('#11')).toBeInTheDocument();
    });
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('Diana')).toBeInTheDocument();

    // Trigger refresh failure -> inline alert appears while existing data stays visible
    phase = 'fail';
    fireEvent.click(screen.getByRole('button', { name: /refresh/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Upstream timeout during refresh');
    });
    expect(screen.getByText('#11')).toBeInTheDocument();
  });

  it('displays empty states when zero orders exist and navigates with status filters', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));

    let ordersResponse = [];
    apiClient.defaults.adapter = async (config) => {
      const { url = '' } = config;
      if (url === '/admin/dashboard/summary') {
        return {
          status: 200,
          data: {
            totalProducts: 0,
            totalOrders: ordersResponse.length,
            totalCustomers: 1,
            totalRevenue: ordersResponse.reduce(
              (s, o) => (o.status === 'CANCELLED' ? s : s + o.totalAmount),
              0
            ),
            lowStockProducts: 0,
            lowStockThreshold: 5,
          },
          headers: {},
          config,
        };
      }
      if (url === '/admin/orders') {
        return { status: 200, data: ordersResponse, headers: {}, config };
      }
      if (url === '/products') {
        return {
          status: 200,
          data: { content: [], totalElements: 0, totalPages: 0 },
          headers: {},
          config,
        };
      }
      if (url === '/categories') {
        return { status: 200, data: [], headers: {}, config };
      }
      if (url === '/admin/users') {
        return {
          status: 200,
          data: { content: [], totalElements: 1, totalPages: 1 },
          headers: {},
          config,
        };
      }
      throw new Error(`Unhandled URL: ${url}`);
    };

    const emptyView = renderApp('/admin/dashboard');
    await waitFor(() => {
      expect(screen.getByText('No order breakdown yet')).toBeInTheDocument();
    });
    expect(screen.getByText('No orders yet')).toBeInTheDocument();
    emptyView.unmount();

    ordersResponse = [
      {
        id: 21,
        userName: 'Alice',
        orderDate: '2026-12-14T10:00:00',
        totalAmount: 1500,
        status: 'PENDING',
      },
      {
        id: 22,
        userName: 'Bob',
        orderDate: '2026-12-14T11:00:00',
        totalAmount: 2500,
        status: 'DELIVERED',
      },
    ];

    renderApp('/admin/dashboard');
    await waitFor(() => {
      expect(screen.getByText('#22')).toBeInTheDocument();
    });

    // Click PENDING status link to navigate to /admin/orders?status=PENDING
    const pendingLink = screen.getByRole('link', { name: /pending/i });
    fireEvent.click(pendingLink);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^orders$/i })).toBeInTheDocument();
    });
    expect(screen.getByText('All Orders (1)')).toBeInTheDocument();
    expect(screen.getByText('#21')).toBeInTheDocument();
    expect(screen.queryByText('#22')).not.toBeInTheDocument();
  });

  it('shows error state if dashboard requests fail', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));

    apiClient.defaults.adapter = async (config) => {
      const err = new Error('Server error');
      err.config = config;
      err.response = { status: 500, data: 'Something went wrong: DB down', headers: {}, config };
      throw err;
    };

    renderApp('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong: DB down');
    });
  });
});
