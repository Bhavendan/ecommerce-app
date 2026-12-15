import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Info,
  Package,
  Save,
  Search,
  Warehouse,
} from 'lucide-react';
import {
  Badge,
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
  Pagination,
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
  adjustAvailableQuantity,
  getInventoryByProductId,
  getInventoryMovements,
} from '../../services/inventoryService';
import { parseApiError } from '../../utils/errorUtils';
import { validatePositiveIntegerQuantity } from '../../utils/cartValidation';
import {
  formatDateTime,
  getMovementTypeBadgeVariant,
} from '../../utils/formatters';

const MOVEMENTS_PAGE_SIZE = 20;

export function AdminInventoryPage() {
  const { productId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const movementPage = Math.max(
    0,
    Number.parseInt(searchParams.get('page') || '0', 10) || 0
  );

  const [prevProductId, setPrevProductId] = useState(productId);
  const [lookupInput, setLookupInput] = useState(productId || '');
  const [lookupError, setLookupError] = useState('');

  // Adjustment form state
  const [adjustedInputOverride, setAdjustedInputOverride] = useState(null);
  const [adjustFieldError, setAdjustFieldError] = useState('');
  const [adjustSubmitError, setAdjustSubmitError] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  if (productId !== prevProductId) {
    setPrevProductId(productId);
    setLookupInput(productId || '');
    setLookupError('');
    setAdjustedInputOverride(null);
    setAdjustFieldError('');
    setAdjustSubmitError('');
  }

  const fetchInventoryData = useCallback(async () => {
    const [invData, movData] = await Promise.all([
      getInventoryByProductId(productId),
      getInventoryMovements(productId, {
        page: movementPage,
        size: MOVEMENTS_PAGE_SIZE,
      }),
    ]);
    return { invData, movData };
  }, [productId, movementPage]);

  const {
    data,
    loading,
    error,
    reload: loadInventoryData,
  } = useAsyncResource(fetchInventoryData, {
    enabled: Boolean(productId),
    errorFallback: 'Failed to load inventory details.',
  });

  const inventory = data?.invData ?? null;
  const movementsPageData = data?.movData ?? null;
  const newAvailableInput =
    adjustedInputOverride !== null
      ? adjustedInputOverride
      : inventory
      ? String(inventory.availableQuantity ?? 0)
      : '';

  useDocumentTitle(
    inventory
      ? `${inventory.productName} · Inventory`
      : productId
      ? `Product #${productId} · Inventory`
      : 'Inventory · Admin'
  );

  const handleLookupSubmit = (event) => {
    event.preventDefault();
    setLookupError('');
    const validation = validatePositiveIntegerQuantity(lookupInput);
    if (!validation.valid) {
      setLookupError('Enter a valid positive product ID.');
      return;
    }
    navigate(`/admin/inventory/${validation.value}`);
  };

  const handleAdjustStock = async (event) => {
    event.preventDefault();
    setAdjustFieldError('');
    setAdjustSubmitError('');

    const trimmed = String(newAvailableInput).trim();
    const numeric = Number(trimmed);

    if (
      trimmed === '' ||
      Number.isNaN(numeric) ||
      !Number.isInteger(numeric) ||
      numeric < 0
    ) {
      setAdjustFieldError('Available quantity must be a non-negative whole number.');
      return;
    }

    setAdjusting(true);
    try {
      await adjustAvailableQuantity(productId, numeric);
      setAdjustedInputOverride(null);
      notify({
        variant: 'success',
        title: 'Inventory adjusted',
        description: `Available stock set to ${numeric} units.`,
      });
      // Reset to page 0 so the newest STOCK_ADJUSTMENT movement is visible immediately
      if (movementPage !== 0) {
        setSearchParams({ page: '0' });
      } else {
        await loadInventoryData();
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to adjust inventory.');
      setAdjustSubmitError(parsed.message);
      if (parsed.fieldErrors.availableQuantity) {
        setAdjustFieldError(parsed.fieldErrors.availableQuantity);
      }
    } finally {
      setAdjusting(false);
    }
  };

  const movements = movementsPageData?.content || [];
  const totalMovementPages = movementsPageData?.totalPages ?? 0;
  const totalMovements = movementsPageData?.totalElements ?? 0;
  const currentMovementPage = movementsPageData?.number ?? movementPage;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Inspect stock on hand, reserved quantities, available stock, and movement audit logs per product."
        actions={
          <Link
            to="/admin/products"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Package className="h-4 w-4" />
            Browse Products
          </Link>
        }
      />

      {/* Product Lookup Card */}
      <Card>
        <CardHeader>
          <CardTitle>Lookup Product Inventory</CardTitle>
          <CardDescription>
            Enter a product ID or open inventory directly from any row in Admin Products.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            noValidate
            onSubmit={handleLookupSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-start"
          >
            <Input
              label="Product ID"
              type="number"
              min="1"
              step="1"
              placeholder="e.g. 1"
              value={lookupInput}
              error={lookupError}
              onChange={(e) => {
                setLookupInput(e.target.value);
                if (lookupError) setLookupError('');
              }}
              containerClassName="sm:w-64"
              required
            />
            <Button type="submit" className="sm:mt-6">
              <Search className="h-4 w-4" />
              Inspect Inventory
            </Button>
          </form>

          {!productId && (
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
              <div>
                <p className="font-medium text-slate-800">
                  Per-product inventory endpoint active
                </p>
                <p className="mt-0.5">
                  The backend does not provide a global all-inventory or global movement
                  history endpoint. Select a product from{' '}
                  <Link
                    to="/admin/products"
                    className="font-medium text-blue-600 hover:text-blue-700"
                  >
                    Admin Products
                  </Link>{' '}
                  or enter a Product ID above.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {productId && loading ? (
        <LoadingState label={`Loading inventory for product #${productId}...`} />
      ) : productId && error ? (
        <ErrorState message={error} onRetry={loadInventoryData} />
      ) : (
        productId &&
        inventory && (
          <>
            {/* Inventory Summary + Adjustment Form */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>{inventory.productName}</CardTitle>
                    <CardDescription>
                      Product #{inventory.productId} · Inventory Record #{inventory.id}
                    </CardDescription>
                  </div>
                  <span className="text-xs text-slate-500">
                    Updated: {formatDateTime(inventory.updatedAt)}
                  </span>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Quantity On Hand
                      </p>
                      <p className="mt-1.5 text-2xl font-semibold text-slate-900">
                        {inventory.quantityOnHand}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Physical warehouse units
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Reserved Quantity
                      </p>
                      <p className="mt-1.5 text-2xl font-semibold text-amber-700">
                        {inventory.reservedQuantity}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Held by PENDING / CONFIRMED orders
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">
                        Available Quantity
                      </p>
                      <p className="mt-1.5 text-2xl font-semibold text-emerald-700">
                        {inventory.availableQuantity}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        On Hand − Reserved
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Adjust Available Stock</CardTitle>
                  <CardDescription>
                    Updates <code className="font-mono">quantityOnHand</code> to{' '}
                    <code className="font-mono">newAvailable + reserved</code>.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAdjustStock} className="space-y-4" noValidate>
                    {adjustSubmitError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                        <span>{adjustSubmitError}</span>
                      </div>
                    )}

                    <Input
                      label="New Available Quantity"
                      name="availableQuantity"
                      type="number"
                      min="0"
                      step="1"
                      value={newAvailableInput}
                      onChange={(e) => {
                        setAdjustedInputOverride(e.target.value);
                        if (adjustFieldError) setAdjustFieldError('');
                        if (adjustSubmitError) setAdjustSubmitError('');
                      }}
                      error={adjustFieldError}
                      required
                    />

                    <Button type="submit" className="w-full" loading={adjusting}>
                      <Save className="h-4 w-4" />
                      Save Stock Adjustment
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Movement History Table */}
            <Card>
              <CardHeader>
                <CardTitle>Stock Movement History ({totalMovements})</CardTitle>
                <CardDescription>
                  Audit log of STOCK_ADJUSTMENT, RESERVATION, RELEASE, and SHIPMENT events.
                </CardDescription>
              </CardHeader>

              {movements.length === 0 ? (
                <CardContent>
                  <EmptyState
                    icon={Warehouse}
                    title="No stock movements recorded"
                    description="Movements will appear here after stock adjustments, order reservations, cancellations, or shipments."
                  />
                </CardContent>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Movement Type</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead>On Hand (Prev → New)</TableHead>
                        <TableHead>Reserved (Prev → New)</TableHead>
                        <TableHead>Order Ref</TableHead>
                        <TableHead>Changed By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {movements.map((mov) => (
                        <TableRow key={mov.id}>
                          <TableCell className="text-xs text-slate-600">
                            {formatDateTime(mov.createdAt)}
                          </TableCell>
                          <TableCell>
                            <Badge variant={getMovementTypeBadgeVariant(mov.movementType)}>
                              {mov.movementType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {mov.quantity}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            <span className="inline-flex items-center gap-1">
                              {mov.previousQuantityOnHand}
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <strong className="text-slate-900">
                                {mov.newQuantityOnHand}
                              </strong>
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            <span className="inline-flex items-center gap-1">
                              {mov.previousReservedQuantity}
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <strong className="text-slate-900">
                                {mov.newReservedQuantity}
                              </strong>
                            </span>
                          </TableCell>
                          <TableCell className="text-xs">
                            {mov.referenceId ? (
                              <Link
                                to={`/admin/orders/${mov.referenceId}`}
                                className="font-mono font-medium text-blue-600 hover:text-blue-700"
                              >
                                #{mov.referenceId}
                              </Link>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">
                            {mov.changedBy}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  <Pagination
                    page={currentMovementPage}
                    totalPages={totalMovementPages}
                    totalElements={totalMovements}
                    onPageChange={(nextPage) =>
                      setSearchParams({ page: String(nextPage) })
                    }
                  />
                </>
              )}
            </Card>
          </>
        )
      )}
    </div>
  );
}
