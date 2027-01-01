import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AppRoutes } from '../App';
import apiClient from '../services/apiClient';
import { getStoredToken, setStoredToken } from '../utils/authStorage';

function encodeBase64Url(obj) {
  const json = JSON.stringify(obj);
  return btoa(json).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function createFakeJwt(payload) {
  const header = encodeBase64Url({ alg: 'HS256', typ: 'JWT' });
  const body = encodeBase64Url(payload);
  return `${header}.${body}.signature`;
}

function renderWithRouter(initialPath = '/login') {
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

describe('Stage 2 Authentication & Role-Based Access', () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    window.localStorage.clear();
    apiClient.defaults.adapter = async (config) => ({
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      data: { items: [], totalAmount: 0 },
    });
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  it('handles successful login with raw JWT string and attaches Bearer header on protected requests', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const rawJwt = createFakeJwt({ sub: 'alice@example.com', iat: futureExp - 3600, exp: futureExp });

    const adapterSpy = vi.fn(async (config) => {
      if (config.url === '/public/login') {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: rawJwt,
        };
      }
      return {
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
        data: { ok: true },
      };
    });
    apiClient.defaults.adapter = adapterSpy;

    renderWithRouter('/login');

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alice@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'Secret123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /product catalog/i })).toBeInTheDocument();
    });

    expect(getStoredToken()).toBe(rawJwt);
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();

    // Trigger a protected API request and verify Authorization header
    await apiClient.get('/cart');
    const cartCallConfig = adapterSpy.mock.calls.find(([cfg]) => cfg.url === '/cart')[0];
    expect(cartCallConfig.headers.Authorization).toBe(`Bearer ${rawJwt}`);
  });

  it('displays error banner on incorrect credentials (401)', async () => {
    apiClient.defaults.adapter = async (config) => {
      const err = new Error('Request failed with status code 401');
      err.config = config;
      err.response = {
        status: 401,
        data: 'Invalid email or password',
        headers: {},
        config,
      };
      throw err;
    };

    renderWithRouter('/login');

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alice@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'wrongpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
    expect(getStoredToken()).toBeNull();
  });

  it('blocks admin pages when JWT lacks a verified role claim (current backend behavior)', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const tokenWithoutRole = createFakeJwt({ sub: 'admin@example.com', exp: futureExp });
    setStoredToken(tokenWithoutRole);

    renderWithRouter('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/admin role verification unavailable/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('heading', { name: /^dashboard$/i })).not.toBeInTheDocument();
  });

  it('blocks customer with verified USER role from accessing admin pages', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const customerToken = createFakeJwt({
      sub: 'customer@example.com',
      role: 'USER',
      exp: futureExp,
    });
    setStoredToken(customerToken);

    renderWithRouter('/admin/products');

    await waitFor(() => {
      expect(screen.getByText(/administrator access required/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/product catalog/i)).not.toBeInTheDocument();
  });

  it('allows admin with verified ADMIN role claim to access admin pages', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const adminToken = createFakeJwt({
      sub: 'boss@example.com',
      role: 'ADMIN',
      exp: futureExp,
    });
    setStoredToken(adminToken);

    renderWithRouter('/admin/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^dashboard$/i })).toBeInTheDocument();
    });
    expect(screen.getAllByText('boss@example.com').length).toBeGreaterThan(0);
  });

  it('allows authenticated customer to access protected customer pages (/cart, /orders)', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const customerToken = createFakeJwt({
      sub: 'shopper@example.com',
      exp: futureExp,
    });
    setStoredToken(customerToken);

    renderWithRouter('/cart');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /shopping cart/i })).toBeInTheDocument();
    });
  });

  it('redirects unauthenticated direct navigation to protected pages to /login', async () => {
    renderWithRouter('/orders');

    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
  });

  it('logs out by clearing token and redirecting to /login', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const token = createFakeJwt({ sub: 'shopper@example.com', exp: futureExp });
    setStoredToken(token);

    renderWithRouter('/cart');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /shopping cart/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /logout/i }));

    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
    expect(getStoredToken()).toBeNull();
  });

  it('clears expired token on startup and rejects protected API calls with expired token', async () => {
    const pastExp = Math.floor(Date.now() / 1000) - 120;
    const expiredToken = createFakeJwt({ sub: 'expired@example.com', exp: pastExp });
    setStoredToken(expiredToken);

    renderWithRouter('/cart');

    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/expired/i);
    expect(getStoredToken()).toBeNull();

    // Also test request interceptor behavior if an expired token is present in storage
    setStoredToken(expiredToken);
    await act(async () => {
      await expect(apiClient.get('/orders')).rejects.toThrow(/session expired/i);
    });
    expect(getStoredToken()).toBeNull();
  });

  it('registers a new user and redirects to /login on success, and maps 400 validation errors', async () => {
    const adapterSpy = vi.fn(async (config) => {
      const payload = JSON.parse(config.data);
      if (payload.email === 'bad@example.com') {
        const err = new Error('Validation failed');
        err.config = config;
        err.response = {
          status: 400,
          data: { email: 'Invalid email' },
          headers: {},
          config,
        };
        throw err;
      }
      return {
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
        data: { id: 1, name: payload.name, email: payload.email, role: 'USER' },
      };
    });
    apiClient.defaults.adapter = adapterSpy;

    renderWithRouter('/register');

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'New User' },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'bad@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'Password123' },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'Password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid email')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'newuser@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/email address/i)).toHaveValue('newuser@example.com');
  });

  it('validates login/registration fields, toggles password visibility, and clears malformed tokens gracefully', async () => {
    // 1. Malformed token on boot is cleared and displays invalid-session alert
    setStoredToken('not-a-valid-jwt');
    renderWithRouter('/cart');

    await waitFor(() => {
      expect(screen.getByText(/sign in to your account/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/invalid/i);
    expect(getStoredToken()).toBeNull();

    // 2. Login form field validation & password visibility toggle
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'not-an-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();

    const loginPasswordInput = screen.getByLabelText(/^password/i);
    expect(loginPasswordInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /show field value/i }));
    expect(loginPasswordInput).toHaveAttribute('type', 'text');

    // 3. Registration password confirmation validation
    fireEvent.click(screen.getByRole('link', { name: /create an account/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /create an account/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Alex' },
    });
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'alex@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'Secret123' },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'Different123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  it('redirects verified ADMIN login to /admin/dashboard and toggles mobile storefront navigation', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const adminJwt = createFakeJwt({
      sub: 'admin@example.com',
      role: 'ADMIN',
      exp: futureExp,
    });

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/public/login') {
        return { status: 200, data: adminJwt, headers: {}, config };
      }
      if (config.url === '/admin/orders') {
        return { status: 200, data: [], headers: {}, config };
      }
      if (config.url === '/products') {
        return {
          status: 200,
          data: { content: [], totalElements: 0, totalPages: 0 },
          headers: {},
          config,
        };
      }
      if (config.url === '/categories') {
        return { status: 200, data: [], headers: {}, config };
      }
      if (config.url === '/admin/users') {
        return {
          status: 200,
          data: { content: [], totalElements: 1, totalPages: 1 },
          headers: {},
          config,
        };
      }
      throw new Error(`Unhandled URL: ${config.url}`);
    };

    const view = renderWithRouter('/login');
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'Admin123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^dashboard$/i })).toBeInTheDocument();
    });
    view.unmount();

    // Verify customer storefront navigation shows Admin Console for verified ADMIN & mobile drawer works
    renderWithRouter('/products');
    await waitFor(() => {
      expect(screen.getByRole('link', { name: /admin console/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /toggle store navigation/i }));
    expect(screen.getByRole('navigation', { name: /mobile store navigation/i })).toBeInTheDocument();
  });
});
