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

describe('Stage 4 Customer Shopping Workflow', () => {
  const originalAdapter = apiClient.defaults.adapter;

  let inventory;
  let product;
  let cartsByEmail;
  let orders;
  let nextOrderId;

  beforeEach(() => {
    window.localStorage.clear();
    inventory = {
      productId: 10,
      quantityOnHand: 10,
      reservedQuantity: 0,
    };
    product = {
      id: 10,
      name: 'Studio Headphones',
      description: 'Closed-back reference headphones',
      price: 2500,
      categoryId: 1,
      categoryName: 'Audio',
    };
    cartsByEmail = {};
    orders = [];
    nextOrderId = 101;
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  function installWorkflowAdapter({ currentEmail = 'customer@example.com' } = {}) {
    const spy = vi.fn(async (config) => {
      const { method = 'get', url = '', params = {}, data } = config;
      const m = method.toLowerCase();

      if (m === 'post' && url === '/public/login') {
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const futureExp = Math.floor(Date.now() / 1000) + 3600;
        const jwt = createJwt({ sub: body.email, exp: futureExp });
        return { status: 200, data: jwt, headers: {}, config };
      }

      if (m === 'get' && url === '/categories') {
        return {
          status: 200,
          data: [{ id: 1, name: 'Audio' }],
          headers: {},
          config,
        };
      }

      if (m === 'get' && url === '/products') {
        const available = inventory.quantityOnHand - inventory.reservedQuantity;
        return {
          status: 200,
          data: {
            content: [{ ...product, stock: available }],
            number: 0,
            size: 8,
            totalElements: 1,
            totalPages: 1,
          },
          headers: {},
          config,
        };
      }

      if (m === 'get' && url === '/products/10') {
        const available = inventory.quantityOnHand - inventory.reservedQuantity;
        return {
          status: 200,
          data: { ...product, stock: available },
          headers: {},
          config,
        };
      }

      if (m === 'get' && url === '/cart') {
        const cart = cartsByEmail[currentEmail];
        if (!cart) {
          const err = new Error('Not found');
          err.config = config;
          err.response = { status: 404, data: 'Cart not found', headers: {}, config };
          throw err;
        }
        return { status: 200, data: structuredClone(cart), headers: {}, config };
      }

      if (m === 'post' && url === '/cart/add') {
        const qty = Number(params.quantity);
        const available = inventory.quantityOnHand - inventory.reservedQuantity;
        if (!cartsByEmail[currentEmail]) {
          cartsByEmail[currentEmail] = {
            id: 1,
            userId: 1,
            userName: 'Customer',
            items: [],
            totalAmount: 0,
          };
        }
        const cart = cartsByEmail[currentEmail];
        const existing = cart.items.find((i) => i.productId === Number(params.productId));
        const nextQty = (existing ? existing.quantity : 0) + qty;
        if (available < nextQty) {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = { status: 400, data: 'Insufficient stock', headers: {}, config };
          throw err;
        }
        if (existing) {
          existing.quantity = nextQty;
          existing.subtotal = nextQty * product.price;
        } else {
          // Matches actual backend CartItemDto (no cartItemId exposed)
          cart.items.push({
            productId: product.id,
            productName: product.name,
            quantity: qty,
            price: product.price,
            subtotal: qty * product.price,
          });
        }
        cart.totalAmount = cart.items.reduce((sum, i) => sum + i.subtotal, 0);
        return { status: 200, data: structuredClone(cart), headers: {}, config };
      }

      if (m === 'put' && /^\/cart\/items\/\d+$/.test(url)) {
        const cartItemId = Number(url.split('/').pop());
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const nextQty = Number(body.quantity);
        const cart = cartsByEmail[currentEmail];
        const idx = cart ? cart.items.findIndex((i) => i.cartItemId === cartItemId) : -1;
        if (idx === -1) {
          const err = new Error('Not found');
          err.config = config;
          err.response = { status: 404, data: 'Cart item not found', headers: {}, config };
          throw err;
        }
        if (nextQty < 0) {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = { status: 400, data: 'Quantity cannot be negative', headers: {}, config };
          throw err;
        }
        const item = cart.items[idx];
        const available = inventory.quantityOnHand - inventory.reservedQuantity;
        if (nextQty > item.quantity && available < nextQty) {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = { status: 400, data: 'Insufficient stock', headers: {}, config };
          throw err;
        }
        if (nextQty === 0) {
          cart.items.splice(idx, 1);
        } else {
          item.quantity = nextQty;
          item.subtotal = nextQty * item.price;
        }
        cart.totalAmount = cart.items.reduce((sum, i) => sum + i.subtotal, 0);
        return { status: 200, data: structuredClone(cart), headers: {}, config };
      }

      if (m === 'delete' && /^\/cart\/remove\/\d+$/.test(url)) {
        const cartItemId = Number(url.split('/').pop());
        const cart = cartsByEmail[currentEmail];
        if (cart) {
          cart.items = cart.items.filter((i) => i.cartItemId !== cartItemId);
          cart.totalAmount = cart.items.reduce((sum, i) => sum + i.subtotal, 0);
        }
        return { status: 204, data: '', headers: {}, config };
      }

      if (m === 'delete' && url === '/cart/clear') {
        if (cartsByEmail[currentEmail]) {
          cartsByEmail[currentEmail].items = [];
          cartsByEmail[currentEmail].totalAmount = 0;
        }
        return { status: 204, data: '', headers: {}, config };
      }

      if (m === 'post' && url === '/orders/place') {
        const cart = cartsByEmail[currentEmail];
        if (!cart || cart.items.length === 0) {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = { status: 400, data: 'Cart is empty', headers: {}, config };
          throw err;
        }
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const available = inventory.quantityOnHand - inventory.reservedQuantity;
        const item = cart.items[0];
        if (available < item.quantity) {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = {
            status: 400,
            data: `Insufficient stock for product: ${product.name}`,
            headers: {},
            config,
          };
          throw err;
        }

        // Reserve inventory
        inventory.reservedQuantity += item.quantity;

        const order = {
          id: nextOrderId++,
          userId: 1,
          userName: 'Customer',
          userEmail: currentEmail,
          items: cart.items.map((ci) => ({ ...ci })),
          totalAmount: cart.totalAmount,
          status: 'PENDING',
          orderDate: '2026-12-14T20:30:00',
          shippingRecipient: body.recipient,
          shippingPhone: body.phone,
          shippingAddressLine1: body.addressLine1,
          shippingAddressLine2: body.addressLine2,
          shippingCity: body.city,
          shippingState: body.state,
          shippingPostalCode: body.postalCode,
          shippingCountry: body.country,
          statusHistory: [
            {
              previousStatus: null,
              newStatus: 'PENDING',
              changedBy: currentEmail,
              changedAt: '2026-12-14T20:30:00',
            },
          ],
        };
        orders.push(order);
        cart.items = [];
        cart.totalAmount = 0;
        return { status: 201, data: structuredClone(order), headers: {}, config };
      }

      if (m === 'get' && url === '/orders') {
        const userOrders = orders.filter((o) => o.userEmail === currentEmail);
        return { status: 200, data: structuredClone(userOrders), headers: {}, config };
      }

      if (m === 'get' && /^\/orders\/\d+$/.test(url)) {
        const id = Number(url.split('/').pop());
        const found = orders.find((o) => o.id === id && o.userEmail === currentEmail);
        if (!found) {
          const err = new Error('Not Found');
          err.config = config;
          err.response = { status: 404, data: 'Order not found', headers: {}, config };
          throw err;
        }
        return { status: 200, data: structuredClone(found), headers: {}, config };
      }

      if (m === 'delete' && /^\/orders\/\d+$/.test(url)) {
        const id = Number(url.split('/').pop());
        const found = orders.find((o) => o.id === id && o.userEmail === currentEmail);
        if (!found) {
          const err = new Error('Not Found');
          err.config = config;
          err.response = { status: 404, data: 'Order not found', headers: {}, config };
          throw err;
        }
        if (found.status !== 'PENDING' && found.status !== 'CONFIRMED') {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = {
            status: 400,
            data: `Order cannot be cancelled from status: ${found.status}`,
            headers: {},
            config,
          };
          throw err;
        }
        // Release reserved inventory
        found.items.forEach((it) => {
          inventory.reservedQuantity -= it.quantity;
        });
        const prev = found.status;
        found.status = 'CANCELLED';
        found.statusHistory.push({
          previousStatus: prev,
          newStatus: 'CANCELLED',
          changedBy: currentEmail,
          changedAt: '2026-12-14T20:35:00',
        });
        return { status: 204, data: '', headers: {}, config };
      }

      throw new Error(`Unhandled request: ${m} ${url}`);
    });

    apiClient.defaults.adapter = spy;
    return spy;
  }

  it('completes Login -> Browse -> Add to Cart -> Checkout -> Place Order -> View Order -> Cancel Order and verifies inventory reservation & release', async () => {
    const spy = installWorkflowAdapter();

    renderApp('/login');

    // 1. Login
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'customer@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Pass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    // 2. Browse Products (initial available stock = 10)
    await waitFor(() => {
      expect(screen.getByText('Studio Headphones')).toBeInTheDocument();
    });
    expect(screen.getByText('In stock (10)')).toBeInTheDocument();

    // 3. Add to Cart (adds 1 unit, twice -> quantity 2)
    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/cart/add', params: { productId: 10, quantity: 1 } })
      );
    });
    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }));
    await waitFor(() => {
      expect(cartsByEmail['customer@example.com'].items[0].quantity).toBe(2);
    });

    // 4. Navigate to Cart
    const storeNav = screen.getByRole('navigation', { name: /store navigation/i });
    fireEvent.click(within(storeNav).getByRole('link', { name: /^cart$/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /shopping cart/i })).toBeInTheDocument();
    });
    expect(screen.getByText('Studio Headphones')).toBeInTheDocument();
    expect(screen.getByText(/individual item removal unavailable/i)).toBeInTheDocument();

    // Remove button must remain disabled when cartItemId is not provided (never substitutes productId)
    expect(screen.getByRole('button', { name: /^remove$/i })).toBeDisabled();

    // 5. Proceed to Checkout
    fireEvent.click(screen.getByRole('link', { name: /proceed to checkout/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /checkout/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/recipient name/i), {
      target: { value: 'Bhavendan' },
    });
    fireEvent.change(screen.getByLabelText(/phone number/i), {
      target: { value: '+91 9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/address line 1/i), {
      target: { value: '12 MG Road' },
    });
    fireEvent.change(screen.getByLabelText(/^city/i), {
      target: { value: 'Bengaluru' },
    });
    fireEvent.change(screen.getByLabelText(/^state/i), {
      target: { value: 'Karnataka' },
    });
    fireEvent.change(screen.getByLabelText(/postal code/i), {
      target: { value: '560001' },
    });
    fireEvent.change(screen.getByLabelText(/country/i), {
      target: { value: 'India' },
    });

    // 6. Place Order
    fireEvent.click(screen.getByRole('button', { name: /place order/i }));

    await waitFor(() => {
      expect(screen.getByText(/order #101 has been placed/i)).toBeInTheDocument();
    });

    // Verify inventory reservation (2 reserved out of 10 -> 8 available)
    expect(inventory.reservedQuantity).toBe(2);
    expect(inventory.quantityOnHand - inventory.reservedQuantity).toBe(8);

    // 7. Navigate to Order Details and verify shipping snapshot + status history
    fireEvent.click(screen.getByRole('link', { name: /view order details/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /order #101/i })).toBeInTheDocument();
    });
    expect(screen.getByText('Bhavendan')).toBeInTheDocument();
    expect(screen.getByText(/12 MG Road/)).toBeInTheDocument();

    // 8. Cancel eligible PENDING order -> inventory reservation released
    fireEvent.click(screen.getByRole('button', { name: /cancel order/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(screen.getAllByText('CANCELLED').length).toBeGreaterThan(0);
    });
    expect(inventory.reservedQuantity).toBe(0);
    expect(inventory.quantityOnHand - inventory.reservedQuantity).toBe(10);

    // 9. Verify My Orders & Product Catalog reflect cancellation and restored stock
    fireEvent.click(within(storeNav).getByRole('link', { name: /^my orders$/i }));
    await waitFor(() => {
      expect(screen.getByText('#101')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /^cancel$/i })).not.toBeInTheDocument();

    fireEvent.click(within(storeNav).getByRole('link', { name: /^products$/i }));
    await waitFor(() => {
      expect(screen.getByText('In stock (10)')).toBeInTheDocument();
    });
  });

  it('handles empty cart (404), clears cart, and enforces order ownership on 404', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'customer@example.com', exp: futureExp }));
    installWorkflowAdapter();

    const cartView = renderApp('/cart');
    await waitFor(() => {
      expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    });
    cartView.unmount();

    // Accessing non-owned or missing order returns 404
    orders.push({
      id: 999,
      userEmail: 'otheruser@example.com',
      items: [],
      totalAmount: 100,
      status: 'PENDING',
      orderDate: '2026-12-14T18:00:00',
      statusHistory: [],
    });

    renderApp('/orders/999');
    await waitFor(() => {
      expect(screen.getByText('Order not found')).toBeInTheDocument();
    });
  });

  it('supports additive cart quantity controls, validates invalid inputs, refreshes totals, and shows API errors', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'customer@example.com', exp: futureExp }));

    cartsByEmail['customer@example.com'] = {
      id: 1,
      userId: 1,
      userName: 'Customer',
      items: [
        {
          productId: 10,
          productName: 'Studio Headphones',
          quantity: 2,
          price: 2500,
          subtotal: 5000,
        },
      ],
      totalAmount: 5000,
    };

    const baseAdapter = installWorkflowAdapter();
    let failNextClear = true;
    const spy = vi.fn(async (config) => {
      if (config.method?.toLowerCase() === 'delete' && config.url === '/cart/clear' && failNextClear) {
        failNextClear = false;
        const err = new Error('Internal Server Error');
        err.config = config;
        err.response = { status: 500, data: 'Failed to clear cart in database', headers: {}, config };
        throw err;
      }
      return baseAdapter(config);
    });
    apiClient.defaults.adapter = spy;

    renderApp('/cart');
    await waitFor(() => {
      expect(screen.getByText('Studio Headphones')).toBeInTheDocument();
    });

    // Decrement and Remove stay disabled when unsupported by backend
    expect(screen.getByRole('button', { name: /decrease quantity for studio headphones/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^remove$/i })).toBeDisabled();

    // Quick +1 increment calls POST /cart/add with quantity: 1 and refreshes totals
    fireEvent.click(screen.getByRole('button', { name: /increase quantity for studio headphones/i }));
    await waitFor(() => {
      expect(screen.getByTestId('cart-qty-10')).toHaveTextContent('3');
    });
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/cart/add', params: { productId: 10, quantity: 1 } })
    );
    expect(screen.getAllByText(/7,500\.00/).length).toBeGreaterThanOrEqual(2);

    // Invalid custom quantity (0 and 1.5) blocked on client without API call
    const customInput = screen.getByLabelText(/additional quantity for studio headphones/i);
    const addButton = screen.getByRole('button', { name: /add quantity for studio headphones/i });
    const callsBeforeValidation = spy.mock.calls.length;

    fireEvent.change(customInput, { target: { value: '0' } });
    fireEvent.click(addButton);
    expect(screen.getByRole('alert')).toHaveTextContent('Quantity must be at least 1.');
    expect(spy.mock.calls.length).toBe(callsBeforeValidation);

    fireEvent.change(customInput, { target: { value: '1.5' } });
    fireEvent.click(addButton);
    expect(screen.getByRole('alert')).toHaveTextContent('Quantity must be a whole number.');
    expect(spy.mock.calls.length).toBe(callsBeforeValidation);

    // Valid custom additive quantity (4) updates cart total (3 + 4 = 7 -> 17,500.00)
    fireEvent.change(customInput, { target: { value: '4' } });
    fireEvent.click(addButton);
    await waitFor(() => {
      expect(screen.getByTestId('cart-qty-10')).toHaveTextContent('7');
    });
    expect(screen.getAllByText(/17,500\.00/).length).toBeGreaterThanOrEqual(2);

    // Exceeding available stock (7 + 5 = 12 > 10) surfaces backend "Insufficient stock" error
    fireEvent.change(customInput, { target: { value: '5' } });
    fireEvent.click(addButton);
    await waitFor(() => {
      expect(screen.getAllByText('Insufficient stock').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByTestId('cart-qty-10')).toHaveTextContent('7');

    // Clear cart API error shows inside confirmation dialog, retry clears cart
    fireEvent.click(screen.getByRole('button', { name: /clear cart/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /clear cart/i }));
    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent('Failed to clear cart in database');
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /clear cart/i }));
    await waitFor(() => {
      expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    });
  });

  it('validates quantities on ProductsPage and ProductDetailsPage before submitting and surfaces backend stock errors', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'customer@example.com', exp: futureExp }));
    const spy = installWorkflowAdapter();

    // 1. ProductsPage validation + custom quantity
    const catalogView = renderApp('/products');
    await waitFor(() => {
      expect(screen.getByText('Studio Headphones')).toBeInTheDocument();
    });

    const cardQtyInput = screen.getByLabelText(/quantity for studio headphones/i);
    const addToCartBtn = screen.getByRole('button', { name: /add to cart/i });
    const initialCalls = spy.mock.calls.length;

    fireEvent.change(cardQtyInput, { target: { value: '12' } });
    fireEvent.click(addToCartBtn);
    expect(screen.getByRole('alert')).toHaveTextContent('Only 10 units available in stock.');
    expect(spy.mock.calls.length).toBe(initialCalls);

    fireEvent.change(cardQtyInput, { target: { value: '6' } });
    fireEvent.click(addToCartBtn);
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/cart/add', params: { productId: 10, quantity: 6 } })
      );
    });
    catalogView.unmount();

    // 2. ProductDetailsPage validation + backend cumulative Insufficient stock error (6 in cart + 5 requested > 10)
    renderApp('/products/10');
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Studio Headphones' })).toBeInTheDocument();
    });

    const detailQtyInput = screen.getByLabelText(/^quantity/i);
    const detailSubmitBtn = screen.getByRole('button', { name: /add to cart/i });

    fireEvent.change(detailQtyInput, { target: { value: '-3' } });
    fireEvent.click(detailSubmitBtn);
    expect(screen.getByRole('alert')).toHaveTextContent('Quantity must be at least 1.');

    fireEvent.change(detailQtyInput, { target: { value: '5' } });
    fireEvent.click(detailSubmitBtn);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Insufficient stock');
    });
  });

  it('displays order summaries, status filtering, status progression, cancellation feedback, and account menu without exposing JWT', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = createJwt({ sub: 'customer@example.com', role: 'USER', exp: futureExp });
    setStoredToken(token);

    orders.push(
      {
        id: 201,
        userEmail: 'customer@example.com',
        userName: 'Customer',
        items: [
          {
            productId: 10,
            productName: 'Studio Headphones',
            quantity: 1,
            price: 2500,
            subtotal: 2500,
          },
        ],
        totalAmount: 2500,
        status: 'CONFIRMED',
        orderDate: '2026-12-14T10:00:00',
        shippingRecipient: 'Customer',
        shippingPhone: '9876543210',
        shippingAddressLine1: '10 Residency Rd',
        shippingCity: 'Bengaluru',
        shippingState: 'KA',
        shippingPostalCode: '560025',
        shippingCountry: 'India',
        statusHistory: [
          {
            previousStatus: null,
            newStatus: 'PENDING',
            changedBy: 'customer@example.com',
            changedAt: '2026-12-14T10:00:00',
          },
          {
            previousStatus: 'PENDING',
            newStatus: 'CONFIRMED',
            changedBy: 'admin@example.com',
            changedAt: '2026-12-14T12:00:00',
          },
        ],
      },
      {
        id: 202,
        userEmail: 'customer@example.com',
        userName: 'Customer',
        items: [
          {
            productId: 10,
            productName: 'Studio Headphones',
            quantity: 2,
            price: 2500,
            subtotal: 5000,
          },
        ],
        totalAmount: 5000,
        status: 'SHIPPED',
        orderDate: '2026-12-15T09:00:00',
        shippingRecipient: 'Customer',
        shippingPhone: '9876543210',
        shippingAddressLine1: '10 Residency Rd',
        shippingCity: 'Bengaluru',
        shippingState: 'KA',
        shippingPostalCode: '560025',
        shippingCountry: 'India',
        statusHistory: [
          {
            previousStatus: null,
            newStatus: 'PENDING',
            changedBy: 'customer@example.com',
            changedAt: '2026-12-15T09:00:00',
          },
          {
            previousStatus: 'PENDING',
            newStatus: 'CONFIRMED',
            changedBy: 'admin@example.com',
            changedAt: '2026-12-15T10:00:00',
          },
          {
            previousStatus: 'CONFIRMED',
            newStatus: 'SHIPPED',
            changedBy: 'admin@example.com',
            changedAt: '2026-12-15T11:00:00',
          },
        ],
      }
    );

    const baseAdapter = installWorkflowAdapter();
    let failFirstCancel = true;
    apiClient.defaults.adapter = async (config) => {
      if (config.method?.toLowerCase() === 'delete' && config.url === '/orders/201' && failFirstCancel) {
        failFirstCancel = false;
        const err = new Error('Bad Request');
        err.config = config;
        err.response = { status: 400, data: 'Temporary lock conflict while cancelling', headers: {}, config };
        throw err;
      }
      return baseAdapter(config);
    };

    renderApp('/orders');
    await waitFor(() => {
      expect(screen.getByText('#202')).toBeInTheDocument();
    });

    // Account menu shows email & role without exposing raw JWT
    fireEvent.click(screen.getByRole('button', { name: /account menu/i }));
    const accountMenu = screen.getByRole('menu', { name: /customer account details/i });
    expect(within(accountMenu).getByText('customer@example.com')).toBeInTheDocument();
    expect(within(accountMenu).getByText(/role: customer/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(token);

    // Filter status -> empty state -> reset filter
    fireEvent.change(screen.getByLabelText(/filter orders by status/i), {
      target: { value: 'DELIVERED' },
    });
    expect(screen.getByText('No delivered orders')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /show all orders/i }));
    expect(screen.getByText('#201')).toBeInTheDocument();

    // Cancel #201 -> first fails with inline alert, retry succeeds with status feedback banner
    const row201 = screen.getByText('#201').closest('tr');
    fireEvent.click(within(row201).getByRole('button', { name: /^cancel$/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        'Temporary lock conflict while cancelling'
      );
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /confirm cancellation/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/order #201 was cancelled/i).length).toBeGreaterThanOrEqual(2);
    });

    // Inspect SHIPPED order #202 details -> clear progression & non-cancellable notice
    const row202 = screen.getByText('#202').closest('tr');
    fireEvent.click(within(row202).getByRole('link', { name: /details/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /order #202/i })).toBeInTheDocument();
    });
    const progression = screen.getByRole('list', { name: /order status progression/i });
    expect(within(progression).getByText('Pending')).toBeInTheDocument();
    expect(within(progression).getByText('Confirmed')).toBeInTheDocument();
    expect(within(progression).getByText('Shipped')).toBeInTheDocument();
    expect(within(progression).getByText('Delivered')).toBeInTheDocument();
    expect(screen.getByText(/can no longer be cancelled/i)).toBeInTheDocument();
  });

  it('supports cart item quantity increment, decrement, zero-removal via PUT /cart/items/{cartItemId} and item deletion', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'customer@example.com', exp: futureExp }));

    cartsByEmail['customer@example.com'] = {
      id: 1,
      userId: 1,
      userName: 'Customer',
      items: [
        {
          cartItemId: 77,
          productId: 10,
          productName: 'Studio Headphones',
          quantity: 2,
          price: 2500,
          subtotal: 5000,
        },
      ],
      totalAmount: 5000,
    };

    const spy = installWorkflowAdapter();
    renderApp('/cart');

    await waitFor(() => {
      expect(screen.getByText('Studio Headphones')).toBeInTheDocument();
    });

    // Decrement button and Remove button are enabled when cartItemId is present
    const decBtn = screen.getByRole('button', { name: /decrease quantity for studio headphones/i });
    const incBtn = screen.getByRole('button', { name: /increase quantity for studio headphones/i });
    expect(decBtn).toBeEnabled();
    expect(screen.getByRole('button', { name: /^remove$/i })).toBeEnabled();

    // Increment (+1): calls PUT /cart/items/77 with { quantity: 3 }
    fireEvent.click(incBtn);
    await waitFor(() => {
      expect(screen.getByTestId('cart-qty-10')).toHaveTextContent('3');
    });
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'put',
        url: '/cart/items/77',
        data: JSON.stringify({ quantity: 3 }),
      })
    );

    // Decrement (-1): calls PUT /cart/items/77 with { quantity: 2 }
    fireEvent.click(decBtn);
    await waitFor(() => {
      expect(screen.getByTestId('cart-qty-10')).toHaveTextContent('2');
    });
    expect(screen.getAllByText(/5,000\.00/).length).toBeGreaterThanOrEqual(2);

    // Negative exact quantity blocked on client
    const setInput = screen.getByLabelText(/set quantity for studio headphones/i);
    const updateBtn = screen.getByRole('button', { name: /update quantity for studio headphones/i });
    fireEvent.change(setInput, { target: { value: '-1' } });
    fireEvent.click(updateBtn);
    expect(screen.getByRole('alert')).toHaveTextContent('Quantity cannot be negative.');

    // Setting exact quantity to 0 removes the item via PUT /cart/items/77
    fireEvent.change(setInput, { target: { value: '0' } });
    fireEvent.click(updateBtn);
    await waitFor(() => {
      expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    });
  });
});
