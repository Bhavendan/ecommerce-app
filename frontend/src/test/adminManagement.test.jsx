import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('Stage 5 Admin Order, Inventory, and User Management', () => {
  const originalAdapter = apiClient.defaults.adapter;

  let inventories;
  let movements;
  let orders;
  let users;
  let nextMovementId;

  beforeEach(() => {
    window.localStorage.clear();

    inventories = {
      10: {
        id: 1,
        productId: 10,
        productName: 'Mechanical Keyboard',
        quantityOnHand: 20,
        reservedQuantity: 4,
        updatedAt: '2026-12-14T19:00:00',
      },
    };

    movements = [
      {
        id: 1,
        productId: 10,
        movementType: 'RESERVATION',
        quantity: 4,
        previousQuantityOnHand: 20,
        newQuantityOnHand: 20,
        previousReservedQuantity: 0,
        newReservedQuantity: 4,
        referenceId: 501,
        changedBy: 'customer@example.com',
        createdAt: '2026-12-14T18:55:00',
      },
    ];
    nextMovementId = 2;

    orders = [
      {
        id: 501,
        userId: 2,
        userName: 'Alice Customer',
        items: [
          {
            productId: 10,
            productName: 'Mechanical Keyboard',
            quantity: 4,
            price: 3000,
            subtotal: 12000,
          },
        ],
        totalAmount: 12000,
        status: 'PENDING',
        orderDate: '2026-12-14T18:55:00',
        shippingRecipient: 'Alice Customer',
        shippingPhone: '9876543210',
        shippingAddressLine1: '100 Park Ave',
        shippingAddressLine2: '',
        shippingCity: 'Mumbai',
        shippingState: 'MH',
        shippingPostalCode: '400001',
        shippingCountry: 'India',
        statusHistory: [
          {
            previousStatus: null,
            newStatus: 'PENDING',
            changedBy: 'customer@example.com',
            changedAt: '2026-12-14T18:55:00',
          },
        ],
      },
    ];

    users = [
      { id: 1, name: 'Admin User', email: 'admin@example.com', role: 'ADMIN' },
      { id: 2, name: 'Alice Customer', email: 'customer@example.com', role: 'USER' },
    ];
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  function installAdminMockAdapter() {
    const spy = vi.fn(async (config) => {
      const { method = 'get', url = '', params = {}, data } = config;
      const m = method.toLowerCase();

      // Admin Orders
      if (m === 'get' && url === '/admin/orders') {
        return { status: 200, data: structuredClone(orders), headers: {}, config };
      }

      if (m === 'get' && /^\/admin\/orders\/\d+$/.test(url)) {
        const orderId = Number(url.split('/').pop());
        const order = orders.find((o) => o.id === orderId);
        return { status: 200, data: structuredClone(order), headers: {}, config };
      }

      if (m === 'put' && /^\/admin\/orders\/\d+\/status\/[A-Za-z]+$/.test(url)) {
        const parts = url.split('/');
        const newStatus = parts[parts.length - 1].toUpperCase();
        const orderId = Number(parts[parts.length - 3]);
        const order = orders.find((o) => o.id === orderId);

        const prevStatus = order.status;
        if (newStatus === 'SHIPPED') {
          order.items.forEach((item) => {
            const inv = inventories[item.productId];
            const prevOnHand = inv.quantityOnHand;
            const prevRes = inv.reservedQuantity;
            inv.quantityOnHand -= item.quantity;
            inv.reservedQuantity -= item.quantity;
            movements.unshift({
              id: nextMovementId++,
              productId: item.productId,
              movementType: 'SHIPMENT',
              quantity: item.quantity,
              previousQuantityOnHand: prevOnHand,
              newQuantityOnHand: inv.quantityOnHand,
              previousReservedQuantity: prevRes,
              newReservedQuantity: inv.reservedQuantity,
              referenceId: order.id,
              changedBy: 'admin@example.com',
              createdAt: '2026-12-14T19:10:00',
            });
          });
        } else if (newStatus === 'CANCELLED') {
          order.items.forEach((item) => {
            const inv = inventories[item.productId];
            const prevOnHand = inv.quantityOnHand;
            const prevRes = inv.reservedQuantity;
            inv.reservedQuantity -= item.quantity;
            movements.unshift({
              id: nextMovementId++,
              productId: item.productId,
              movementType: 'RELEASE',
              quantity: item.quantity,
              previousQuantityOnHand: prevOnHand,
              newQuantityOnHand: inv.quantityOnHand,
              previousReservedQuantity: prevRes,
              newReservedQuantity: inv.reservedQuantity,
              referenceId: order.id,
              changedBy: 'admin@example.com',
              createdAt: '2026-12-14T19:10:00',
            });
          });
        }

        order.status = newStatus;
        order.statusHistory.push({
          previousStatus: prevStatus,
          newStatus,
          changedBy: 'admin@example.com',
          changedAt: '2026-12-14T19:10:00',
        });

        return { status: 200, data: structuredClone(order), headers: {}, config };
      }

      // Admin Inventory (global list & per-product)
      if (m === 'get' && url === '/admin/inventory') {
        const lowOnly = params.lowStock === true || params.lowStock === 'true';
        const page = Number(params.page ?? 0);
        const size = Number(params.size ?? 10);
        const allItems = Object.values(inventories).map((inv) => {
          const available = inv.quantityOnHand - inv.reservedQuantity;
          return {
            ...inv,
            availableQuantity: available,
            lowStock: available <= 5,
          };
        });
        const filtered = lowOnly ? allItems.filter((i) => i.lowStock) : allItems;
        return {
          status: 200,
          data: {
            content: filtered.slice(page * size, page * size + size),
            number: page,
            size,
            totalElements: filtered.length,
            totalPages: Math.max(1, Math.ceil(filtered.length / size)),
          },
          headers: {},
          config,
        };
      }

      if (m === 'get' && /^\/admin\/inventory\/\d+$/.test(url)) {
        const productId = Number(url.split('/').pop());
        const inv = inventories[productId];
        return {
          status: 200,
          data: {
            ...inv,
            availableQuantity: inv.quantityOnHand - inv.reservedQuantity,
          },
          headers: {},
          config,
        };
      }

      if (m === 'put' && /^\/admin\/inventory\/\d+\/available-quantity$/.test(url)) {
        const parts = url.split('/');
        const productId = Number(parts[parts.length - 2]);
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const inv = inventories[productId];
        const prevOnHand = inv.quantityOnHand;
        const prevRes = inv.reservedQuantity;
        const prevAvail = prevOnHand - prevRes;

        inv.quantityOnHand = Number(body.availableQuantity) + inv.reservedQuantity;
        const changedQty = Math.abs(Number(body.availableQuantity) - prevAvail);
        if (changedQty > 0) {
          movements.unshift({
            id: nextMovementId++,
            productId,
            movementType: 'STOCK_ADJUSTMENT',
            quantity: changedQty,
            previousQuantityOnHand: prevOnHand,
            newQuantityOnHand: inv.quantityOnHand,
            previousReservedQuantity: prevRes,
            newReservedQuantity: inv.reservedQuantity,
            referenceId: null,
            changedBy: 'admin@example.com',
            createdAt: '2026-12-14T19:20:00',
          });
        }

        return {
          status: 200,
          data: {
            ...inv,
            availableQuantity: inv.quantityOnHand - inv.reservedQuantity,
          },
          headers: {},
          config,
        };
      }

      if (m === 'get' && /^\/admin\/inventory\/\d+\/movements$/.test(url)) {
        const parts = url.split('/');
        const productId = Number(parts[parts.length - 2]);
        const filtered = movements.filter((mv) => mv.productId === productId);
        return {
          status: 200,
          data: {
            content: filtered,
            number: Number(params.page ?? 0),
            size: Number(params.size ?? 20),
            totalElements: filtered.length,
            totalPages: 1,
          },
          headers: {},
          config,
        };
      }

      // Admin Users
      if (m === 'get' && url === '/admin/users') {
        return {
          status: 200,
          data: {
            content: structuredClone(users),
            number: Number(params.page ?? 0),
            size: Number(params.size ?? 10),
            totalElements: users.length,
            totalPages: 1,
          },
          headers: {},
          config,
        };
      }

      if (m === 'get' && /^\/admin\/users\/\d+$/.test(url)) {
        const id = Number(url.split('/').pop());
        const u = users.find((usr) => usr.id === id);
        return { status: 200, data: { ...u }, headers: {}, config };
      }

      if (m === 'put' && /^\/admin\/users\/\d+$/.test(url)) {
        const id = Number(url.split('/').pop());
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const u = users.find((usr) => usr.id === id);
        u.name = body.name;
        u.email = body.email;
        u.role = body.role;
        return { status: 200, data: { ...u }, headers: {}, config };
      }

      if (m === 'delete' && /^\/admin\/users\/\d+$/.test(url)) {
        const id = Number(url.split('/').pop());
        users = users.filter((usr) => usr.id !== id);
        return { status: 204, data: '', headers: {}, config };
      }

      throw new Error(`Unhandled request: ${m} ${url}`);
    });

    apiClient.defaults.adapter = spy;
    return spy;
  }

  it('transitions order PENDING -> CONFIRMED -> SHIPPED -> DELIVERED and deducts inventory on shipment', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));
    installAdminMockAdapter();

    renderApp('/admin/orders/501');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /order #501/i })).toBeInTheDocument();
    });

    // PENDING allows CONFIRMED & CANCELLED (not SHIPPED or DELIVERED)
    expect(screen.getByRole('button', { name: /mark confirmed/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /mark cancelled/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /mark shipped/i })).not.toBeInTheDocument();

    // PENDING -> CONFIRMED
    fireEvent.click(screen.getByRole('button', { name: /mark confirmed/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm confirmed/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /mark shipped/i })).toBeInTheDocument();
    });

    // CONFIRMED -> SHIPPED (deducts 4 from quantityOnHand 20->16 and reserved 4->0)
    fireEvent.click(screen.getByRole('button', { name: /mark shipped/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm shipped/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /mark delivered/i })).toBeInTheDocument();
    });

    expect(inventories[10].quantityOnHand).toBe(16);
    expect(inventories[10].reservedQuantity).toBe(0);

    // SHIPPED -> DELIVERED (terminal)
    fireEvent.click(screen.getByRole('button', { name: /mark delivered/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm delivered/i }));

    await waitFor(() => {
      expect(screen.getByText(/terminal status/i)).toBeInTheDocument();
    });

    // Navigate to Inventory inspection for product #10 to verify SHIPMENT movement
    fireEvent.click(screen.getByRole('link', { name: /inspect/i }));
    await waitFor(() => {
      expect(screen.getByText('SHIPMENT')).toBeInTheDocument();
    });
    expect(screen.getAllByText('16').length).toBeGreaterThan(0);
  });

  it('releases reserved stock when admin cancels an order from /admin/orders', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));
    installAdminMockAdapter();

    renderApp('/admin/orders');

    await waitFor(() => {
      expect(screen.getByText('#501')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^cancelled$/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /confirm cancelled/i }));

    await waitFor(() => {
      expect(within(screen.getByRole('table')).getByText('CANCELLED')).toBeInTheDocument();
    });

    expect(inventories[10].quantityOnHand).toBe(20);
    expect(inventories[10].reservedQuantity).toBe(0);
    expect(movements[0].movementType).toBe('RELEASE');
  });

  it('adjusts available stock and displays paginated movement history', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));
    installAdminMockAdapter();

    renderApp('/admin/inventory/10');

    await waitFor(() => {
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
    });
    expect(screen.getByText('RESERVATION')).toBeInTheDocument();

    // Adjust available quantity from 16 to 25 (quantityOnHand becomes 25 + 4 reserved = 29)
    fireEvent.change(screen.getByLabelText(/new available quantity/i), {
      target: { value: '25' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save stock adjustment/i }));

    await waitFor(() => {
      expect(screen.getByText('STOCK_ADJUSTMENT')).toBeInTheDocument();
    });
    expect(inventories[10].quantityOnHand).toBe(29);
    expect(screen.getAllByText('29').length).toBeGreaterThan(0);
  });

  it('manages users (list, view details, edit, delete) and enforces admin-only authorization', async () => {
    // 1. Non-admin customer blocked from /admin/users
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'customer@example.com', role: 'USER', exp: futureExp }));
    const nonAdminView = renderApp('/admin/users');
    await waitFor(() => {
      expect(screen.getByText(/administrator access required/i)).toBeInTheDocument();
    });
    nonAdminView.unmount();

    // 2. Verified ADMIN manages users
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));
    installAdminMockAdapter();

    renderApp('/admin/users');
    await waitFor(() => {
      expect(screen.getByText('customer@example.com')).toBeInTheDocument();
    });

    // View details
    fireEvent.click(screen.getByRole('button', { name: /view customer@example\.com/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog')).toHaveTextContent('Alice Customer');
    });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^close$/i }));

    // Edit user
    fireEvent.click(screen.getByRole('button', { name: /edit customer@example\.com/i }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText(/full name/i), {
      target: { value: 'Alice Updated' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(screen.getByText('Alice Updated')).toBeInTheDocument();
    });

    // Delete user
    fireEvent.click(screen.getByRole('button', { name: /delete customer@example\.com/i }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /delete user/i }));

    await waitFor(() => {
      expect(screen.queryByText('customer@example.com')).not.toBeInTheDocument();
    });
  });

  it('validates inventory lookup input and resets adjustment draft state when switching productId', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));

    inventories[11] = {
      id: 2,
      productId: 11,
      productName: 'USB-C Hub',
      quantityOnHand: 8,
      reservedQuantity: 1,
      updatedAt: '2026-12-14T19:00:00',
    };
    installAdminMockAdapter();

    renderApp('/admin/inventory/10');
    await waitFor(() => {
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
    });

    // Draft an invalid adjustment on product #10 to trigger field error + override state
    const availableInput = screen.getByLabelText(/new available quantity/i);
    fireEvent.change(availableInput, { target: { value: '-5' } });
    fireEvent.click(screen.getByRole('button', { name: /save stock adjustment/i }));
    expect(
      screen.getByText('Available quantity must be a non-negative whole number.')
    ).toBeInTheDocument();

    // Invalid lookup ID displays inline validation error
    const lookupInput = screen.getByLabelText(/product id/i);
    fireEvent.change(lookupInput, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /inspect inventory/i }));
    expect(screen.getByText('Enter a valid positive product ID.')).toBeInTheDocument();

    // Switching to product #11 clears stale draft override and validation error
    fireEvent.change(lookupInput, { target: { value: '11' } });
    fireEvent.click(screen.getByRole('button', { name: /inspect inventory/i }));

    await waitFor(() => {
      expect(screen.getByText('USB-C Hub')).toBeInTheDocument();
    });
    expect(
      screen.queryByText('Available quantity must be a non-negative whole number.')
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/new available quantity/i)).toHaveValue(7);
  });

  it('displays paginated global inventory list and filters by low-stock threshold', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));

    inventories[11] = {
      id: 2,
      productId: 11,
      productName: 'USB-C Hub',
      quantityOnHand: 4,
      reservedQuantity: 1, // available = 3 -> lowStock
      updatedAt: '2026-12-14T19:00:00',
    };
    const spy = installAdminMockAdapter();

    renderApp('/admin/inventory');

    await waitFor(() => {
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
    });
    expect(screen.getByText('USB-C Hub')).toBeInTheDocument();
    expect(screen.getByText('Low stock')).toBeInTheDocument();

    // Filter to low-stock only
    fireEvent.click(screen.getByLabelText(/low-stock only/i));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/admin/inventory',
          params: expect.objectContaining({ lowStock: true }),
        })
      );
    });
    expect(screen.getByText('USB-C Hub')).toBeInTheDocument();
    expect(screen.queryByText('Mechanical Keyboard')).not.toBeInTheDocument();
  });
});
