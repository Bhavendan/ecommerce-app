import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import {
  addToCart,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItemQuantity,
} from '../../services/cartService';
import {
  validateNonNegativeIntegerQuantity,
  validatePositiveIntegerQuantity,
} from '../../utils/cartValidation';
import { parseApiError } from '../../utils/errorUtils';
import { formatCurrency } from '../../utils/formatters';

export function CartPage() {
  useDocumentTitle('Shopping Cart');

  const { notify } = useToast();

  const [removingItemId, setRemovingItemId] = useState(null);
  const [updatingKey, setUpdatingKey] = useState(null);
  const [addQuantities, setAddQuantities] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [actionError, setActionError] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearError, setClearError] = useState('');
  const [clearing, setClearing] = useState(false);

  const fetchCart = useCallback(async () => {
    try {
      return await getCart();
    } catch (err) {
      // Backend CartServiceImpl throws 404 "Cart not found" for users without a cart row yet
      if (err?.response?.status === 404) {
        return { items: [], totalAmount: 0 };
      }
      throw err;
    }
  }, []);

  const {
    data: cart,
    loading,
    error,
    reload: loadCart,
    setData: setCart,
  } = useAsyncResource(fetchCart, {
    errorFallback: 'Failed to load shopping cart.',
  });

  const items = cart?.items || [];
  const isEmpty = items.length === 0;
  const anyMissingCartItemId = items.some(
    (item) => item.cartItemId == null && item.id == null
  );

  const handleAddUnits = async (item, rawQuantity, modeKey) => {
    setActionError('');
    setRowErrors((prev) => ({ ...prev, [item.productId]: '' }));

    const validation = validatePositiveIntegerQuantity(rawQuantity);
    if (!validation.valid) {
      setRowErrors((prev) => ({ ...prev, [item.productId]: validation.error }));
      notify({
        variant: 'error',
        title: 'Invalid quantity',
        description: validation.error,
      });
      return;
    }

    setUpdatingKey(`${modeKey}-${item.productId}`);
    try {
      const updatedCart = await addToCart({
        productId: item.productId,
        quantity: validation.value,
      });
      if (updatedCart && Array.isArray(updatedCart.items)) {
        setCart(updatedCart);
      } else {
        await loadCart();
      }
      if (modeKey === 'custom') {
        setAddQuantities((prev) => ({ ...prev, [item.productId]: '1' }));
      }
      notify({
        variant: 'success',
        title: 'Cart updated',
        description: `Added ${validation.value} more unit${validation.value === 1 ? '' : 's'} of ${item.productName}.`,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to update item quantity.');
      setActionError(parsed.message);
      setRowErrors((prev) => ({ ...prev, [item.productId]: parsed.message }));
      notify({
        variant: 'error',
        title: 'Quantity update failed',
        description: parsed.message,
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleSetQuantity = async (item, rawQuantity, modeKey) => {
    const itemId = item.cartItemId ?? item.id;
    if (itemId == null) {
      return;
    }

    setActionError('');
    setRowErrors((prev) => ({ ...prev, [item.productId]: '' }));

    const validation = validateNonNegativeIntegerQuantity(rawQuantity);
    if (!validation.valid) {
      setRowErrors((prev) => ({ ...prev, [item.productId]: validation.error }));
      notify({
        variant: 'error',
        title: 'Invalid quantity',
        description: validation.error,
      });
      return;
    }

    setUpdatingKey(`${modeKey}-${item.productId}`);
    try {
      const updatedCart = await updateCartItemQuantity(itemId, validation.value);
      if (updatedCart && Array.isArray(updatedCart.items)) {
        setCart(updatedCart);
      } else {
        await loadCart();
      }
      setAddQuantities((prev) => {
        const next = { ...prev };
        delete next[item.productId];
        return next;
      });
      notify({
        variant: 'success',
        title: validation.value === 0 ? 'Item removed' : 'Cart updated',
        description:
          validation.value === 0
            ? `${item.productName} was removed from your cart.`
            : `${item.productName} quantity updated to ${validation.value}.`,
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to update item quantity.');
      setActionError(parsed.message);
      setRowErrors((prev) => ({ ...prev, [item.productId]: parsed.message }));
      notify({
        variant: 'error',
        title: 'Quantity update failed',
        description: parsed.message,
      });
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleRemoveItem = async (item) => {
    const itemId = item.cartItemId ?? item.id;
    if (itemId == null) {
      return;
    }

    setActionError('');
    setRemovingItemId(itemId);
    try {
      await removeCartItem(itemId);
      notify({
        variant: 'success',
        title: 'Item removed',
        description: `${item.productName} was removed from your cart.`,
      });
      await loadCart();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to remove item from cart.');
      setActionError(parsed.message);
      notify({
        variant: 'error',
        title: 'Remove failed',
        description: parsed.message,
      });
    } finally {
      setRemovingItemId(null);
    }
  };

  const handleClearCart = async () => {
    setActionError('');
    setClearError('');
    setClearing(true);
    try {
      await clearCart();
      notify({
        variant: 'success',
        title: 'Cart cleared',
        description: 'All items were removed from your cart.',
      });
      setClearConfirmOpen(false);
      await loadCart();
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to clear cart.');
      setClearError(parsed.message);
      setActionError(parsed.message);
      notify({
        variant: 'error',
        title: 'Clear cart failed',
        description: parsed.message,
      });
    } finally {
      setClearing(false);
    }
  };

  const totalUnits = items.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return (
    <div>
      <PageHeader
        title="Shopping Cart"
        description="Review selected products and quantities before proceeding to checkout."
        actions={
          !loading &&
          !error &&
          !isEmpty && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setClearError('');
                setClearConfirmOpen(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Cart
            </Button>
          )
        }
      />

      {loading ? (
        <LoadingState label="Loading your cart..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadCart} />
      ) : isEmpty ? (
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Browse the product catalog to add items to your cart."
          action={
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              Browse Products
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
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

            {anyMissingCartItemId && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    Individual item removal unavailable
                  </p>
                  <p className="mt-0.5">
                    The backend <code className="font-mono">CartItemDto</code> does not
                    currently return <code className="font-mono">cartItemId</code> for{' '}
                    <code className="font-mono">DELETE /api/cart/remove/{'{cartItemId}'}</code>,
                    and no quantity-decrement or set-quantity endpoint exists. You can add
                    additional positive quantities using <code className="font-mono">POST /api/cart/add</code>{' '}
                    or clear the entire cart.
                  </p>
                </div>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Cart Items ({items.length})</CardTitle>
              </CardHeader>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Subtotal</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const itemId = item.cartItemId ?? item.id ?? null;
                    const canRemove = itemId !== null;
                    const isRowBusy =
                      updatingKey === `dec-${item.productId}` ||
                      updatingKey === `inc-${item.productId}` ||
                      updatingKey === `set-${item.productId}` ||
                      updatingKey === `custom-${item.productId}`;
                    const customQty =
                      addQuantities[item.productId] ??
                      (canRemove ? String(item.quantity) : '1');
                    const rowError = rowErrors[item.productId] || '';
                    return (
                      <TableRow key={itemId ?? item.productId}>
                        <TableCell>
                          <Link
                            to={`/products/${item.productId}`}
                            className="font-medium text-slate-900 hover:text-blue-600"
                          >
                            {item.productName}
                          </Link>
                          <p className="text-xs text-slate-500">
                            Product #{item.productId}
                          </p>
                        </TableCell>
                        <TableCell>{formatCurrency(item.price)}</TableCell>
                        <TableCell>
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              {canRemove ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Decrease quantity for ${item.productName}`}
                                  disabled={isRowBusy || updatingKey !== null}
                                  loading={updatingKey === `dec-${item.productId}`}
                                  onClick={() =>
                                    handleSetQuantity(
                                      item,
                                      Math.max(0, (item.quantity || 0) - 1),
                                      'dec'
                                    )
                                  }
                                  className="h-7 w-7 px-0"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </Button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  aria-label={`Decrease quantity for ${item.productName}`}
                                  title="Decreasing quantity is unsupported without a backend cart-item update endpoint"
                                  className="inline-flex h-7 w-7 cursor-not-allowed items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-400"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                              )}
                              <span
                                data-testid={`cart-qty-${item.productId}`}
                                className="min-w-[2rem] text-center font-medium text-slate-900"
                              >
                                {item.quantity}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Increase quantity for ${item.productName}`}
                                disabled={isRowBusy || updatingKey !== null}
                                loading={updatingKey === `inc-${item.productId}`}
                                onClick={() =>
                                  canRemove
                                    ? handleSetQuantity(
                                        item,
                                        (item.quantity || 0) + 1,
                                        'inc'
                                      )
                                    : handleAddUnits(item, 1, 'inc')
                                }
                                className="h-7 w-7 px-0"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={canRemove ? 0 : 1}
                                step={1}
                                inputMode="numeric"
                                aria-label={
                                  canRemove
                                    ? `Set quantity for ${item.productName}`
                                    : `Additional quantity for ${item.productName}`
                                }
                                value={customQty}
                                disabled={isRowBusy || updatingKey !== null}
                                onChange={(e) => {
                                  setAddQuantities((prev) => ({
                                    ...prev,
                                    [item.productId]: e.target.value,
                                  }));
                                  if (rowErrors[item.productId]) {
                                    setRowErrors((prev) => ({
                                      ...prev,
                                      [item.productId]: '',
                                    }));
                                  }
                                }}
                                className="h-7 w-16 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={
                                  canRemove
                                    ? `Update quantity for ${item.productName}`
                                    : `Add quantity for ${item.productName}`
                                }
                                disabled={isRowBusy || updatingKey !== null}
                                loading={
                                  updatingKey ===
                                  `${canRemove ? 'set' : 'custom'}-${item.productId}`
                                }
                                onClick={() =>
                                  canRemove
                                    ? handleSetQuantity(item, customQty, 'set')
                                    : handleAddUnits(item, customQty, 'custom')
                                }
                                className="h-7 px-2 text-xs"
                              >
                                {canRemove ? 'Update' : 'Add'}
                              </Button>
                            </div>
                            {rowError && (
                              <p role="alert" className="text-xs text-red-600">
                                {rowError}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-900">
                          {formatCurrency(item.subtotal)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!canRemove}
                            loading={canRemove && removingItemId === itemId}
                            title={
                              canRemove
                                ? `Remove ${item.productName}`
                                : 'Unavailable until backend CartItemDto exposes cartItemId'
                            }
                            onClick={() => handleRemoveItem(item)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </div>

          <div>
            <Card className="h-fit">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Line items</span>
                  <span>{items.length}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Total units</span>
                  <span>{totalUnits}</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-200 pt-3 font-semibold text-slate-900">
                  <span>Total Amount</span>
                  <span>{formatCurrency(cart?.totalAmount ?? 0)}</span>
                </div>
              </CardContent>
              <CardFooter>
                <Link
                  to="/checkout"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </CardFooter>
            </Card>
          </div>
        </div>
      )}

      {/* Clear Cart Confirmation Dialog */}
      <Dialog
        open={clearConfirmOpen}
        onClose={() => !clearing && setClearConfirmOpen(false)}
        title="Clear Shopping Cart"
        description="This will remove every item currently in your cart."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setClearConfirmOpen(false)}
              disabled={clearing}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={clearing}
              onClick={handleClearCart}
            >
              Clear Cart
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {clearError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{clearError}</span>
            </div>
          )}
          <p className="text-sm text-slate-600">
            Are you sure you want to remove all {totalUnits} item(s) from your cart?
          </p>
        </div>
      </Dialog>
    </div>
  );
}
