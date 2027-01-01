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

describe('Stage 3 Product and Category Management', () => {
  const originalAdapter = apiClient.defaults.adapter;

  let dbCategories;
  let dbProducts;
  let nextCategoryId;
  let nextProductId;

  beforeEach(() => {
    window.localStorage.clear();
    dbCategories = [
      { id: 1, name: 'Electronics' },
      { id: 2, name: 'Accessories' },
    ];
    dbProducts = [
      {
        id: 1,
        name: 'Mechanical Keyboard',
        description: 'Tactile switches',
        price: 3499,
        stock: 12,
        categoryId: 1,
        categoryName: 'Electronics',
      },
      {
        id: 2,
        name: 'USB-C Hub',
        description: '7-in-1 adapter',
        price: 1299,
        stock: 3,
        categoryId: 2,
        categoryName: 'Accessories',
      },
      {
        id: 3,
        name: 'Monitor Stand',
        description: 'Aluminum riser',
        price: 1999,
        stock: 0,
        categoryId: 2,
        categoryName: 'Accessories',
      },
    ];
    nextCategoryId = 3;
    nextProductId = 4;
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    vi.restoreAllMocks();
  });

  function installStatefulMockAdapter() {
    const spy = vi.fn(async (config) => {
      const { method = 'get', url = '', params = {}, data } = config;
      const m = method.toLowerCase();

      if (m === 'get' && url === '/categories') {
        return { status: 200, data: [...dbCategories], headers: {}, config };
      }

      if (m === 'post' && url === '/admin/categories') {
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const created = { id: nextCategoryId++, name: body.name };
        dbCategories.push(created);
        return { status: 201, data: created, headers: {}, config };
      }

      if (m === 'put' && url.startsWith('/admin/categories/')) {
        const id = Number(url.split('/').pop());
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const cat = dbCategories.find((c) => c.id === id);
        if (!cat) {
          const err = new Error('Not found');
          err.config = config;
          err.response = { status: 404, data: 'Category not found', headers: {}, config };
          throw err;
        }
        cat.name = body.name;
        dbProducts.forEach((p) => {
          if (p.categoryId === id) p.categoryName = body.name;
        });
        return { status: 200, data: { ...cat }, headers: {}, config };
      }

      if (m === 'delete' && url.startsWith('/admin/categories/')) {
        const id = Number(url.split('/').pop());
        const hasProducts = dbProducts.some((p) => p.categoryId === id);
        if (hasProducts) {
          const err = new Error('Bad request');
          err.config = config;
          err.response = {
            status: 400,
            data: 'Cannot delete category with associated products',
            headers: {},
            config,
          };
          throw err;
        }
        dbCategories = dbCategories.filter((c) => c.id !== id);
        return { status: 204, data: '', headers: {}, config };
      }

      if (m === 'get' && url === '/products') {
        const page = Number(params.page ?? 0);
        const size = Number(params.size ?? 8);
        const sortBy = params.sortBy || 'id';
        const dir = params.direction === 'desc' ? -1 : 1;
        const catId = params.categoryId != null ? Number(params.categoryId) : null;

        const filtered = catId
          ? dbProducts.filter((p) => p.categoryId === catId)
          : dbProducts;

        const sorted = [...filtered].sort((a, b) => {
          if (a[sortBy] < b[sortBy]) return -1 * dir;
          if (a[sortBy] > b[sortBy]) return 1 * dir;
          return 0;
        });
        const slice = sorted.slice(page * size, page * size + size);
        return {
          status: 200,
          data: {
            content: slice,
            number: page,
            size,
            totalElements: sorted.length,
            totalPages: Math.max(1, Math.ceil(sorted.length / size)),
          },
          headers: {},
          config,
        };
      }

      if (m === 'get' && url === '/products/search') {
        const kw = String(params.keyword || '').toLowerCase();
        const catId = params.categoryId != null ? Number(params.categoryId) : null;
        const sortBy = params.sortBy || 'id';
        const dir = params.direction === 'desc' ? -1 : 1;
        const filtered = dbProducts.filter(
          (p) =>
            p.name.toLowerCase().includes(kw) &&
            (catId === null || p.categoryId === catId)
        );
        const sorted = [...filtered].sort((a, b) => {
          if (a[sortBy] < b[sortBy]) return -1 * dir;
          if (a[sortBy] > b[sortBy]) return 1 * dir;
          return 0;
        });
        return {
          status: 200,
          data: {
            content: sorted,
            number: 0,
            size: Number(params.size ?? 8),
            totalElements: sorted.length,
            totalPages: 1,
          },
          headers: {},
          config,
        };
      }

      if (m === 'get' && /^\/products\/\d+$/.test(url)) {
        const id = Number(url.split('/').pop());
        const prod = dbProducts.find((p) => p.id === id);
        if (!prod) {
          const err = new Error('Not found');
          err.config = config;
          err.response = { status: 404, data: 'Product not found', headers: {}, config };
          throw err;
        }
        return { status: 200, data: { ...prod }, headers: {}, config };
      }

      if (m === 'post' && url === '/admin/products') {
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const cat = dbCategories.find((c) => c.id === Number(body.categoryId));
        const created = {
          id: nextProductId++,
          name: body.name,
          description: body.description,
          price: body.price,
          stock: body.stock,
          categoryId: cat.id,
          categoryName: cat.name,
        };
        dbProducts.push(created);
        return { status: 201, data: created, headers: {}, config };
      }

      if (m === 'put' && url.startsWith('/admin/products/')) {
        const id = Number(url.split('/').pop());
        const body = typeof data === 'string' ? JSON.parse(data) : data;
        const prod = dbProducts.find((p) => p.id === id);
        const cat = dbCategories.find((c) => c.id === Number(body.categoryId));
        Object.assign(prod, {
          name: body.name,
          description: body.description,
          price: body.price,
          stock: body.stock,
          categoryId: cat.id,
          categoryName: cat.name,
        });
        return { status: 200, data: { ...prod }, headers: {}, config };
      }

      if (m === 'delete' && url.startsWith('/admin/products/')) {
        const id = Number(url.split('/').pop());
        if (id === 1) {
          const err = new Error('Bad Request');
          err.config = config;
          err.response = {
            status: 400,
            data: 'Cannot delete product with inventory movement history',
            headers: {},
            config,
          };
          throw err;
        }
        dbProducts = dbProducts.filter((p) => p.id !== id);
        return { status: 204, data: '', headers: {}, config };
      }

      if (m === 'post' && url === '/cart/add') {
        return {
          status: 200,
          data: { id: 1, items: [], totalAmount: 0 },
          headers: {},
          config,
        };
      }

      throw new Error(`Unhandled request: ${m} ${url}`);
    });

    apiClient.defaults.adapter = spy;
    return spy;
  }

  it('browses, searches, sorts products and allows authenticated users to add to cart', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'buyer@example.com', exp: futureExp }));

    const spy = installStatefulMockAdapter();
    renderApp('/products');

    await waitFor(() => {
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
    });

    expect(screen.getByText('In stock (12)')).toBeInTheDocument();
    expect(screen.getByText('Low stock (3)')).toBeInTheDocument();
    expect(screen.getAllByText('Out of stock').length).toBeGreaterThan(0);

    // Sort by price desc
    fireEvent.change(screen.getByLabelText(/sort products/i), {
      target: { value: 'price:desc' },
    });
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/products',
          params: expect.objectContaining({ sortBy: 'price', direction: 'desc' }),
        })
      );
    });

    // Search
    fireEvent.change(screen.getByLabelText(/search products/i), {
      target: { value: 'USB' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('USB-C Hub')).toBeInTheDocument();
    });
    expect(screen.queryByText('Mechanical Keyboard')).not.toBeInTheDocument();

    // Add to Cart
    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }));
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/cart/add',
          params: { productId: 2, quantity: 1 },
        })
      );
    });
  });

  it('displays product details page and handles 404 errors', async () => {
    installStatefulMockAdapter();
    renderApp('/products/2');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'USB-C Hub' })).toBeInTheDocument();
    });
    expect(screen.getByText('Low stock (3)')).toBeInTheDocument();

    const { unmount } = renderApp('/products/999');
    await waitFor(() => {
      expect(screen.getByText('Product not found')).toBeInTheDocument();
    });
    unmount();
  });

  it('performs Admin Product CRUD, shows deletion error, and persists across reload', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));
    installStatefulMockAdapter();

    const firstRender = renderApp('/admin/products');

    await waitFor(() => {
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
    });

    // Create product (and verify input retains focus across keystroke re-renders)
    fireEvent.click(screen.getByRole('button', { name: /add product/i }));
    const dialog = screen.getByRole('dialog');
    const productNameInput = within(dialog).getByLabelText(/product name/i);
    productNameInput.focus();
    fireEvent.change(productNameInput, {
      target: { value: 'L' },
    });
    expect(productNameInput).toHaveFocus();
    fireEvent.change(productNameInput, {
      target: { value: 'Laptop Cooling Pad' },
    });
    expect(productNameInput).toHaveFocus();
    fireEvent.change(within(dialog).getByLabelText(/price/i), {
      target: { value: '1499' },
    });
    fireEvent.change(within(dialog).getByLabelText(/initial stock/i), {
      target: { value: '20' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /create product/i }));

    await waitFor(() => {
      expect(screen.getByText('Laptop Cooling Pad')).toBeInTheDocument();
    });

    // Simulate page refresh (unmount and re-mount)
    firstRender.unmount();
    renderApp('/admin/products');
    await waitFor(() => {
      expect(screen.getByText('Laptop Cooling Pad')).toBeInTheDocument();
    });

    // Edit newly created product
    fireEvent.click(screen.getByRole('button', { name: /edit laptop cooling pad/i }));
    const editDialog = screen.getByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText(/product name/i), {
      target: { value: 'Pro Cooling Pad' },
    });
    fireEvent.click(within(editDialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => {
      expect(screen.getByText('Pro Cooling Pad')).toBeInTheDocument();
    });

    // Attempt deleting product #1 (blocked by movement history 400)
    fireEvent.click(screen.getByRole('button', { name: /delete mechanical keyboard/i }));
    const deleteDialog = screen.getByRole('dialog');
    fireEvent.click(within(deleteDialog).getByRole('button', { name: /delete product/i }));

    await waitFor(() => {
      expect(within(deleteDialog).getByRole('alert')).toHaveTextContent(
        'Cannot delete product with inventory movement history'
      );
    });
    fireEvent.click(within(deleteDialog).getByRole('button', { name: /cancel/i }));

    // Delete Pro Cooling Pad (succeeds)
    fireEvent.click(screen.getByRole('button', { name: /delete pro cooling pad/i }));
    const deleteDialog2 = screen.getByRole('dialog');
    fireEvent.click(within(deleteDialog2).getByRole('button', { name: /delete product/i }));
    await waitFor(() => {
      expect(screen.queryByText('Pro Cooling Pad')).not.toBeInTheDocument();
    });
  });

  it('performs Admin Category CRUD and shows error when deleting category with products', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    setStoredToken(createJwt({ sub: 'admin@example.com', role: 'ADMIN', exp: futureExp }));
    installStatefulMockAdapter();

    const view = renderApp('/admin/categories');

    await waitFor(() => {
      expect(screen.getByText('Electronics')).toBeInTheDocument();
    });

    // Create category (and verify input retains focus across keystroke re-renders)
    fireEvent.click(screen.getByRole('button', { name: /new category/i }));
    const createDialog = screen.getByRole('dialog');
    const categoryNameInput = within(createDialog).getByLabelText(/category name/i);
    categoryNameInput.focus();
    fireEvent.change(categoryNameInput, {
      target: { value: 'A' },
    });
    expect(categoryNameInput).toHaveFocus();
    fireEvent.change(categoryNameInput, {
      target: { value: 'Audio' },
    });
    expect(categoryNameInput).toHaveFocus();
    fireEvent.click(within(createDialog).getByRole('button', { name: /create category/i }));

    await waitFor(() => {
      expect(screen.getByText('Audio')).toBeInTheDocument();
    });

    // Rename Audio -> Audio Gear
    fireEvent.click(screen.getByRole('button', { name: /rename audio/i }));
    const renameDialog = screen.getByRole('dialog');
    fireEvent.change(within(renameDialog).getByLabelText(/category name/i), {
      target: { value: 'Audio Gear' },
    });
    fireEvent.click(within(renameDialog).getByRole('button', { name: /save name/i }));

    await waitFor(() => {
      expect(screen.getByText('Audio Gear')).toBeInTheDocument();
    });

    // Simulate page refresh
    view.unmount();
    renderApp('/admin/categories');
    await waitFor(() => {
      expect(screen.getByText('Audio Gear')).toBeInTheDocument();
    });

    // Try deleting Electronics (contains products -> 400 error)
    fireEvent.click(screen.getByRole('button', { name: /delete electronics/i }));
    const delDialog1 = screen.getByRole('dialog');
    fireEvent.click(within(delDialog1).getByRole('button', { name: /delete category/i }));

    await waitFor(() => {
      expect(within(delDialog1).getByRole('alert')).toHaveTextContent(
        'Cannot delete category with associated products'
      );
    });
    fireEvent.click(within(delDialog1).getByRole('button', { name: /cancel/i }));

    // Delete empty Audio Gear (succeeds)
    fireEvent.click(screen.getByRole('button', { name: /delete audio gear/i }));
    const delDialog2 = screen.getByRole('dialog');
    fireEvent.click(within(delDialog2).getByRole('button', { name: /delete category/i }));
    await waitFor(() => {
      expect(screen.queryByText('Audio Gear')).not.toBeInTheDocument();
    });
  });

  it('supports pagination, preserves catalog query across details navigation, and renders clear out-of-stock and empty-search states', async () => {
    for (let i = 4; i <= 10; i += 1) {
      dbProducts.push({
        id: i,
        name: `Catalog Item ${i}`,
        description: `Catalog item description ${i}`,
        price: 500 * i,
        stock: i === 10 ? 0 : 7,
        categoryId: 1,
        categoryName: 'Electronics',
      });
    }

    const spy = installStatefulMockAdapter();
    renderApp('/products?sortBy=price&direction=desc');

    await waitFor(() => {
      expect(screen.getByText('Catalog Item 10')).toBeInTheDocument();
    });

    // Multi-page pagination controls & range display
    expect(screen.getByText('1–8')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));

    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/products',
          params: expect.objectContaining({ page: 1, sortBy: 'price', direction: 'desc' }),
        })
      );
    });
    expect(screen.getByText('9–10')).toBeInTheDocument();

    // Navigate from product listing to details and back while preserving search params
    fireEvent.click(screen.getByRole('link', { name: 'USB-C Hub' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'USB-C Hub' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('link', { name: /back to catalog/i }));
    await waitFor(() => {
      expect(screen.getByText('9–10')).toBeInTheDocument();
    });

    // Search with zero matches -> empty state + Reset search button + sort remains enabled
    fireEvent.change(screen.getByLabelText(/search products/i), {
      target: { value: 'NonexistentItem' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(screen.getByText('No matching products')).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/sort products/i)).toBeEnabled();
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/products/search',
        params: expect.objectContaining({
          keyword: 'NonexistentItem',
          sortBy: 'price',
          direction: 'desc',
        }),
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /reset search/i }));
    await waitFor(() => {
      expect(screen.getByText('Catalog Item 10')).toBeInTheDocument();
    });

    // Category filter calls GET /products with categoryId
    fireEvent.change(screen.getByLabelText(/filter by category/i), {
      target: { value: '2' },
    });
    await waitFor(() => {
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/products',
          params: expect.objectContaining({ categoryId: 2, page: 0 }),
        })
      );
    });
    expect(screen.getByText('USB-C Hub')).toBeInTheDocument();
    expect(screen.queryByText('Mechanical Keyboard')).not.toBeInTheDocument();

    // Clear category filter to return to all items
    fireEvent.change(screen.getByLabelText(/filter by category/i), {
      target: { value: '' },
    });
    await waitFor(() => {
      expect(screen.getByText('Catalog Item 10')).toBeInTheDocument();
    });

    // Inspect out-of-stock product details page
    fireEvent.click(screen.getByRole('link', { name: 'Catalog Item 10' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Catalog Item 10' })).toBeInTheDocument();
    });
    expect(screen.getByText(/currently out of stock\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /out of stock/i })).toBeDisabled();
  });
});
