import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, ShoppingCart } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { getCart } from '../../services/cartService';
import { placeOrder } from '../../services/orderService';
import { parseApiError } from '../../utils/errorUtils';
import { formatCurrency } from '../../utils/formatters';

const INITIAL_ADDRESS = {
  recipient: '',
  phone: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
};

export function CheckoutPage() {
  useDocumentTitle('Checkout');

  const navigate = useNavigate();
  const { notify } = useToast();

  const [address, setAddress] = useState(INITIAL_ADDRESS);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  const fetchCart = useCallback(async () => {
    try {
      return await getCart();
    } catch (err) {
      if (err?.response?.status === 404) {
        return { items: [], totalAmount: 0 };
      }
      throw err;
    }
  }, []);

  const {
    data: cart,
    loading: loadingCart,
    error: cartError,
    reload: loadCart,
  } = useAsyncResource(fetchCart, {
    errorFallback: 'Failed to load cart for checkout.',
  });

  const validateAddress = () => {
    const errors = {};
    const checkRequiredMax = (field, label, maxLen) => {
      const val = (address[field] || '').trim();
      if (!val) {
        errors[field] = `${label} is required`;
      } else if (val.length > maxLen) {
        errors[field] = `${label} must be at most ${maxLen} characters`;
      }
    };

    checkRequiredMax('recipient', 'Recipient name', 100);
    checkRequiredMax('phone', 'Phone number', 20);
    checkRequiredMax('addressLine1', 'Address line 1', 255);
    if ((address.addressLine2 || '').trim().length > 255) {
      errors.addressLine2 = 'Address line 2 must be at most 255 characters';
    }
    checkRequiredMax('city', 'City', 100);
    checkRequiredMax('state', 'State', 100);
    checkRequiredMax('postalCode', 'Postal code', 20);
    checkRequiredMax('country', 'Country', 100);

    return errors;
  };

  const handleFieldChange = (field) => (event) => {
    const { value } = event.target;
    setAddress((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFieldErrors({});
    setSubmitError('');

    const validationErrors = validateAddress();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setPlacingOrder(true);
    try {
      const order = await placeOrder({
        recipient: address.recipient.trim(),
        phone: address.phone.trim(),
        addressLine1: address.addressLine1.trim(),
        addressLine2: address.addressLine2.trim(),
        city: address.city.trim(),
        state: address.state.trim(),
        postalCode: address.postalCode.trim(),
        country: address.country.trim(),
      });

      notify({
        variant: 'success',
        title: 'Order placed',
        description: `Order #${order.id} created and inventory reserved.`,
      });

      navigate(`/orders/${order.id}/confirmation`, {
        replace: true,
        state: { order },
      });
    } catch (err) {
      const parsed = parseApiError(err, 'Could not place order.');
      setSubmitError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setPlacingOrder(false);
    }
  };

  const items = cart?.items || [];

  return (
    <div>
      <PageHeader
        title="Checkout"
        description="Provide your shipping details to place an order and reserve inventory."
        actions={
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to cart
          </Link>
        }
      />

      {loadingCart ? (
        <LoadingState label="Preparing checkout..." />
      ) : cartError ? (
        <ErrorState message={cartError} onRetry={loadCart} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Cannot checkout with an empty cart"
          description="Add one or more products to your cart before placing an order."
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
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Shipping Address</CardTitle>
              <CardDescription>
                Orders are submitted with purchase-time price and address snapshots. No
                payment processing step is required in this backend.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {submitError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{submitError}</span>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2"
                noValidate
              >
                <Input
                  label="Recipient Name"
                  name="recipient"
                  placeholder="Full recipient name"
                  value={address.recipient}
                  onChange={handleFieldChange('recipient')}
                  error={fieldErrors.recipient}
                  maxLength={100}
                  required
                />
                <Input
                  label="Phone Number"
                  name="phone"
                  placeholder="+91 98765 43210"
                  value={address.phone}
                  onChange={handleFieldChange('phone')}
                  error={fieldErrors.phone}
                  maxLength={20}
                  required
                />
                <Input
                  label="Address Line 1"
                  name="addressLine1"
                  placeholder="Street address, building, apartment"
                  containerClassName="sm:col-span-2"
                  value={address.addressLine1}
                  onChange={handleFieldChange('addressLine1')}
                  error={fieldErrors.addressLine1}
                  maxLength={255}
                  required
                />
                <Input
                  label="Address Line 2 (Optional)"
                  name="addressLine2"
                  placeholder="Landmark, suite, floor"
                  containerClassName="sm:col-span-2"
                  value={address.addressLine2}
                  onChange={handleFieldChange('addressLine2')}
                  error={fieldErrors.addressLine2}
                  maxLength={255}
                />
                <Input
                  label="City"
                  name="city"
                  placeholder="City"
                  value={address.city}
                  onChange={handleFieldChange('city')}
                  error={fieldErrors.city}
                  maxLength={100}
                  required
                />
                <Input
                  label="State"
                  name="state"
                  placeholder="State / Province"
                  value={address.state}
                  onChange={handleFieldChange('state')}
                  error={fieldErrors.state}
                  maxLength={100}
                  required
                />
                <Input
                  label="Postal Code"
                  name="postalCode"
                  placeholder="Postal code"
                  value={address.postalCode}
                  onChange={handleFieldChange('postalCode')}
                  error={fieldErrors.postalCode}
                  maxLength={20}
                  required
                />
                <Input
                  label="Country"
                  name="country"
                  placeholder="Country"
                  value={address.country}
                  onChange={handleFieldChange('country')}
                  error={fieldErrors.country}
                  maxLength={100}
                  required
                />

                <div className="pt-2 sm:col-span-2">
                  <Button type="submit" loading={placingOrder}>
                    <CheckCircle2 className="h-4 w-4" />
                    Place Order
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Order Review</CardTitle>
              <CardDescription>
                {items.length} line item(s) to be reserved upon placement.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <ul className="divide-y divide-slate-100">
                {items.map((item) => (
                  <li
                    key={item.cartItemId ?? item.id ?? item.productId}
                    className="flex items-start justify-between gap-3 py-2.5 first:pt-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {item.productName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} × {formatCurrency(item.price)}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between border-t border-slate-200 pt-3 font-semibold text-slate-900">
                <span>Order Total</span>
                <span>{formatCurrency(cart?.totalAmount ?? 0)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
