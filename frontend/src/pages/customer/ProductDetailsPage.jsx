import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  RefreshCw,
  ShoppingCart,
} from 'lucide-react';
import { ProductImagePlaceholder } from '../../components/catalog/ProductImagePlaceholder';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { addToCart } from '../../services/cartService';
import { getProductById } from '../../services/productService';
import { parseApiError } from '../../utils/errorUtils';
import { validatePositiveIntegerQuantity } from '../../utils/cartValidation';
import { cn } from '../../utils/cn';
import { formatCurrency, getStockBadgeInfo } from '../../utils/formatters';

export function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { notify } = useToast();

  const backToCatalogPath =
    typeof location.state?.fromSearch === 'string'
      ? `/products${location.state.fromSearch}`
      : '/products';

  const [quantity, setQuantity] = useState('1');
  const [quantityError, setQuantityError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [adding, setAdding] = useState(false);

  const fetchProduct = useCallback(() => getProductById(id), [id]);

  const {
    data: product,
    loading,
    error,
    reload: loadProduct,
  } = useAsyncResource(fetchProduct, {
    errorFallback: 'Failed to load product details.',
  });

  useDocumentTitle(product?.name || 'Product Details');

  const handleAddToCart = async (event) => {
    event.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setQuantityError('');
    setSubmitError('');

    const validation = validatePositiveIntegerQuantity(quantity, {
      maxStock: product.stock,
    });
    if (!validation.valid) {
      setQuantityError(validation.error);
      notify({
        variant: 'error',
        title: 'Invalid quantity',
        description: validation.error,
      });
      return;
    }

    setAdding(true);
    try {
      await addToCart({ productId: product.id, quantity: validation.value });
      notify({
        variant: 'success',
        title: 'Added to cart',
        description: `${validation.value} × ${product.name} added to your cart.`,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to add item to cart.');
      setSubmitError(parsed.message);
      notify({
        variant: 'error',
        title: 'Unable to add item',
        description: parsed.message,
      });
    } finally {
      setAdding(false);
    }
  };

  if (loading && !product) {
    return <LoadingState label="Loading product details..." />;
  }

  if (error || !product) {
    return (
      <div className="space-y-4">
        <Link
          to={backToCatalogPath}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to catalog
        </Link>
        <ErrorState
          title="Product unavailable"
          message={error || 'Product not found.'}
          onRetry={loadProduct}
        />
        <div className="flex justify-center">
          <Link
            to={backToCatalogPath}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Browse Product Catalog
          </Link>
        </div>
      </div>
    );
  }

  const stockInfo = getStockBadgeInfo(product.stock);
  const isLowStock = stockInfo.inStock && product.stock <= 5;

  return (
    <div className="space-y-5">
      <nav aria-label="Product breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link to={backToCatalogPath} className="font-medium text-slate-600 hover:text-slate-900">
          Products
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        <span className="truncate font-medium text-slate-900">{product.name}</span>
      </nav>

      <PageHeader
        title={product.name}
        description={`Product #${product.id} · ${product.categoryName || 'Uncategorized'}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={loadProduct}
              disabled={loading}
              aria-busy={loading}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Link
              to={backToCatalogPath}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to catalog
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden lg:col-span-2">
          <ProductImagePlaceholder
            productId={product.id}
            name={product.name}
            categoryName={product.categoryName}
            imageUrl={product.imageUrl}
            inStock={stockInfo.inStock}
            size="lg"
          />

          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Product Specifications</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{product.categoryName || 'Uncategorized'}</Badge>
                <Badge variant={stockInfo.variant}>{stockInfo.label}</Badge>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Description
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {product.description || 'No description available for this product.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">Unit Price</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {formatCurrency(product.price)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Available Stock</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {product.stock}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {product.categoryName || 'Uncategorized'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Category ID</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {product.categoryId ?? '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader>
            <CardTitle>Purchase</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-slate-900">
              {formatCurrency(product.price)}
            </p>

            <div
              className={cn(
                'mt-3 rounded-lg border px-3 py-2.5 text-xs',
                !stockInfo.inStock
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : isLowStock
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              )}
            >
              {!stockInfo.inStock ? (
                <p>
                  <strong>Currently out of stock.</strong> This item cannot be added to
                  your cart until inventory is replenished.
                </p>
              ) : isLowStock ? (
                <p>
                  <strong>Low stock:</strong> Only {product.stock} unit
                  {product.stock === 1 ? '' : 's'} remaining to reserve.
                </p>
              ) : (
                <p>
                  <strong>In stock:</strong> {product.stock} units currently available to
                  reserve.
                </p>
              )}
            </div>

            <form noValidate onSubmit={handleAddToCart} className="mt-5 space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{submitError}</span>
                </div>
              )}

              <Input
                label="Quantity"
                type="number"
                min={1}
                max={Math.max(1, product.stock)}
                step={1}
                value={quantity}
                error={quantityError}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  if (quantityError) setQuantityError('');
                  if (submitError) setSubmitError('');
                }}
                disabled={!stockInfo.inStock}
              />

              <Button
                type="submit"
                className="w-full"
                disabled={!stockInfo.inStock}
                loading={adding}
              >
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                {!stockInfo.inStock
                  ? 'Out of stock'
                  : isAuthenticated
                  ? 'Add to Cart'
                  : 'Sign in to Add to Cart'}
              </Button>
            </form>

            {isAuthenticated && (
              <div className="mt-4 border-t border-slate-100 pt-3 text-center">
                <Link
                  to="/cart"
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Go to Shopping Cart
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
