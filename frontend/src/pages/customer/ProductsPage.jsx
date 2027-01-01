import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import { ProductImagePlaceholder } from '../../components/catalog/ProductImagePlaceholder';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { addToCart } from '../../services/cartService';
import { getCategories } from '../../services/categoryService';
import { getProducts, searchProducts } from '../../services/productService';
import { parseApiError } from '../../utils/errorUtils';
import { validatePositiveIntegerQuantity } from '../../utils/cartValidation';
import { cn } from '../../utils/cn';
import { formatCurrency, getStockBadgeInfo } from '../../utils/formatters';

const PAGE_SIZE = 8;

export function ProductsPage() {
  useDocumentTitle('Products');

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();

  const page = Math.max(0, Number.parseInt(searchParams.get('page') || '0', 10) || 0);
  const sortBy = searchParams.get('sortBy') || 'id';
  const direction = searchParams.get('direction') || 'asc';
  const keyword = searchParams.get('keyword') || '';
  const categoryId = searchParams.get('categoryId') || '';

  const [prevKeyword, setPrevKeyword] = useState(keyword);
  const [searchInput, setSearchInput] = useState(keyword);
  if (keyword !== prevKeyword) {
    setPrevKeyword(keyword);
    setSearchInput(keyword);
  }

  const [addingId, setAddingId] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [quantityErrors, setQuantityErrors] = useState({});
  const [actionError, setActionError] = useState('');

  const { data: categoriesData } = useAsyncResource(getCategories, {
    errorFallback: 'Failed to load categories.',
  });
  const categories = Array.isArray(categoriesData) ? categoriesData : [];

  const fetchProducts = useCallback(() => {
    const parsedCategoryId = categoryId ? Number(categoryId) : undefined;
    return keyword.trim()
      ? searchProducts({
          keyword: keyword.trim(),
          page,
          size: PAGE_SIZE,
          sortBy,
          direction,
          categoryId: parsedCategoryId,
        })
      : getProducts({
          page,
          size: PAGE_SIZE,
          sortBy,
          direction,
          categoryId: parsedCategoryId,
        });
  }, [keyword, page, sortBy, direction, categoryId]);

  const {
    data: pageData,
    loading,
    error,
    reload: loadProducts,
  } = useAsyncResource(fetchProducts, {
    errorFallback: 'Failed to load products.',
  });

  const updateQuery = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setSearchParams(next);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    updateQuery({ keyword: searchInput.trim() || null, page: 0 });
  };

  const handleClearSearch = () => {
    setSearchInput('');
    updateQuery({ keyword: null, page: 0 });
  };

  const handleSortChange = (event) => {
    const [nextSortBy, nextDirection] = event.target.value.split(':');
    updateQuery({ sortBy: nextSortBy, direction: nextDirection, page: 0 });
  };

  const handleCategoryChange = (event) => {
    updateQuery({ categoryId: event.target.value || null, page: 0 });
  };

  const handleClearCategory = () => {
    updateQuery({ categoryId: null, page: 0 });
  };

  const handleAddToCart = async (product) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setActionError('');
    setQuantityErrors((prev) => ({ ...prev, [product.id]: '' }));

    const rawQty = quantities[product.id] ?? '1';
    const validation = validatePositiveIntegerQuantity(rawQty, {
      maxStock: product.stock,
    });
    if (!validation.valid) {
      setQuantityErrors((prev) => ({ ...prev, [product.id]: validation.error }));
      notify({
        variant: 'error',
        title: 'Invalid quantity',
        description: validation.error,
      });
      return;
    }

    setAddingId(product.id);
    try {
      await addToCart({ productId: product.id, quantity: validation.value });
      setQuantities((prev) => ({ ...prev, [product.id]: '1' }));
      notify({
        variant: 'success',
        title: 'Added to cart',
        description: `${product.name} (${validation.value} unit${validation.value === 1 ? '' : 's'}) added to your cart.`,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Could not add product to cart.');
      setActionError(parsed.message);
      notify({
        variant: 'error',
        title: 'Unable to add item',
        description: parsed.message,
      });
    } finally {
      setAddingId(null);
    }
  };

  const products = pageData?.content || [];
  const totalPages = pageData?.totalPages ?? 0;
  const totalElements = pageData?.totalElements ?? 0;
  const currentPage = pageData?.number ?? page;
  const isSearchActive = Boolean(keyword.trim());
  const isInitialLoading = loading && !pageData;
  const isUpdating = loading && Boolean(pageData);
  const detailsLinkState = { fromSearch: location.search };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product Catalog"
        description="Browse available items and check real-time stock availability."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadProducts}
              disabled={loading}
              aria-busy={loading}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
                aria-hidden="true"
              />
              Refresh
            </Button>
            {isAuthenticated && (
              <Link
                to="/cart"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                View Cart
              </Link>
            )}
          </div>
        }
      />

      {/* Search & Sort Toolbar */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Search products"
                  placeholder="Search products by name..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-9 pr-8"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button type="submit" variant="outline" size="md" disabled={loading}>
                Search
              </Button>
            </form>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="sm:w-48">
                <Select
                  aria-label="Filter by category"
                  value={categoryId}
                  onChange={handleCategoryChange}
                  disabled={loading}
                >
                  <option value="">All Categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={String(category.id)}>
                      {category.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="sm:w-52">
                <Select
                  aria-label="Sort products"
                  value={`${sortBy}:${direction}`}
                  onChange={handleSortChange}
                  disabled={loading}
                  title="Sort catalog"
                >
                  <option value="id:asc">Sort: Default (ID Asc)</option>
                  <option value="price:asc">Price: Low to High</option>
                  <option value="price:desc">Price: High to Low</option>
                  <option value="name:asc">Name: A to Z</option>
                  <option value="name:desc">Name: Z to A</option>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-2">
              {!isInitialLoading && !error && (
                <span>
                  <strong className="font-semibold text-slate-800">{totalElements}</strong>{' '}
                  {totalElements === 1 ? 'product' : 'products'} found
                </span>
              )}
              {categoryId && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                  Category:{' '}
                  <strong className="text-slate-900">
                    {categories.find((c) => String(c.id) === String(categoryId))?.name ||
                      `#${categoryId}`}
                  </strong>
                  <button
                    type="button"
                    onClick={handleClearCategory}
                    className="ml-1 font-medium text-blue-600 hover:text-blue-700"
                  >
                    Clear
                  </button>
                </span>
              )}
              {isSearchActive && (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700">
                  Query: <strong className="text-slate-900">&ldquo;{keyword}&rdquo;</strong>
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="ml-1 font-medium text-blue-600 hover:text-blue-700"
                  >
                    Clear
                  </button>
                </span>
              )}
              {isUpdating && (
                <span role="status" className="text-blue-600">
                  Updating catalog...
                </span>
              )}
            </div>

            <span>Live catalog stock &amp; sorting</span>
          </div>
        </CardContent>
      </Card>

      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p>{actionError}</p>
          </div>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="font-medium text-red-700 hover:text-red-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {isInitialLoading ? (
        <CardGridSkeleton cards={8} label="Loading products..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadProducts} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title={isSearchActive ? 'No matching products' : 'No products found'}
          description={
            isSearchActive
              ? `No products matched "${keyword}". Try another search term.`
              : 'There are currently no products available in the catalog.'
          }
          action={
            isSearchActive ? (
              <Button variant="outline" size="sm" onClick={handleClearSearch}>
                Reset search
              </Button>
            ) : (
              <Button variant="outline" size="sm" onClick={loadProducts}>
                Refresh catalog
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          <div
            className={cn(
              'grid grid-cols-1 gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
              isUpdating && 'pointer-events-none opacity-60'
            )}
          >
            {products.map((product) => {
              const stockInfo = getStockBadgeInfo(product.stock);
              return (
                <Card
                  key={product.id}
                  className={cn(
                    'flex flex-col justify-between overflow-hidden',
                    !stockInfo.inStock && 'bg-slate-50/60'
                  )}
                >
                  <div>
                    <Link
                      to={`/products/${product.id}`}
                      state={detailsLinkState}
                      className="block focus:outline-none"
                      aria-label={`View details for ${product.name}`}
                    >
                      <ProductImagePlaceholder
                        productId={product.id}
                        name={product.name}
                        categoryName={product.categoryName}
                        imageUrl={product.imageUrl}
                        inStock={stockInfo.inStock}
                      />
                    </Link>

                    <CardContent className="flex-1 p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <Badge variant="neutral">
                          {product.categoryName || 'Uncategorized'}
                        </Badge>
                        <Badge variant={stockInfo.variant}>{stockInfo.label}</Badge>
                      </div>

                      <Link
                        to={`/products/${product.id}`}
                        state={detailsLinkState}
                        className="mt-3 block text-base font-semibold text-slate-900 hover:text-blue-600"
                      >
                        {product.name}
                      </Link>

                      <p className="mt-1.5 line-clamp-2 min-h-[2.5rem] text-xs text-slate-500">
                        {product.description || 'No description provided.'}
                      </p>

                      <div className="mt-4 flex items-baseline justify-between gap-2">
                        <p className="text-lg font-semibold text-slate-900">
                          {formatCurrency(product.price)}
                        </p>
                        {stockInfo.inStock ? (
                          <span className="text-xs text-slate-500">
                            {product.stock} available
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-rose-600">
                            Currently unavailable
                          </span>
                        )}
                      </div>

                      {stockInfo.inStock ? (
                        <div className="mt-3">
                          <div className="flex items-center gap-2">
                            <label
                              htmlFor={`product-qty-${product.id}`}
                              className="text-xs font-medium text-slate-600"
                            >
                              Qty
                            </label>
                            <input
                              id={`product-qty-${product.id}`}
                              type="number"
                              min={1}
                              max={Math.max(1, product.stock)}
                              step={1}
                              inputMode="numeric"
                              aria-label={`Quantity for ${product.name}`}
                              value={quantities[product.id] ?? '1'}
                              disabled={addingId === product.id}
                              onChange={(e) => {
                                setQuantities((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }));
                                if (quantityErrors[product.id]) {
                                  setQuantityErrors((prev) => ({
                                    ...prev,
                                    [product.id]: '',
                                  }));
                                }
                              }}
                              className="h-8 w-20 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                          </div>
                          {quantityErrors[product.id] && (
                            <p role="alert" className="mt-1 text-xs text-red-600">
                              {quantityErrors[product.id]}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                          Restock pending. Check details for specs.
                        </p>
                      )}
                    </CardContent>
                  </div>

                  <CardFooter className="gap-2 bg-slate-50/70">
                    <Link
                      to={`/products/${product.id}`}
                      state={detailsLinkState}
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Details
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!stockInfo.inStock}
                      loading={addingId === product.id}
                      onClick={() => handleAddToCart(product)}
                      className="flex-1"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                      {!stockInfo.inStock
                        ? 'Out of stock'
                        : isAuthenticated
                        ? 'Add to Cart'
                        : 'Sign in to Buy'}
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          <Card>
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              totalElements={totalElements}
              pageSize={PAGE_SIZE}
              currentCount={products.length}
              loading={loading}
              onPageChange={(nextPage) => updateQuery({ page: nextPage })}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
