import { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Warehouse,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
  Textarea,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import { getCategories } from '../../services/categoryService';
import {
  createProduct,
  deleteProduct,
  getProducts,
  searchProducts,
  updateProduct,
} from '../../services/productService';
import { parseApiError } from '../../utils/errorUtils';
import { formatCurrency, getStockBadgeInfo } from '../../utils/formatters';

const PAGE_SIZE = 8;

const EMPTY_FORM = {
  name: '',
  description: '',
  price: '',
  stock: '',
  categoryId: '',
};

export function AdminProductsPage() {
  useDocumentTitle('Products · Admin');

  const [searchParams, setSearchParams] = useSearchParams();
  const { notify } = useToast();

  const page = Math.max(0, Number.parseInt(searchParams.get('page') || '0', 10) || 0);
  const sortBy = searchParams.get('sortBy') || 'id';
  const direction = searchParams.get('direction') || 'asc';
  const keyword = searchParams.get('keyword') || '';

  const [prevKeyword, setPrevKeyword] = useState(keyword);
  const [searchInput, setSearchInput] = useState(keyword);
  if (keyword !== prevKeyword) {
    setPrevKeyword(keyword);
    setSearchInput(keyword);
  }

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formSubmitError, setFormSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  // Details modal state
  const [viewingProduct, setViewingProduct] = useState(null);

  // Delete confirmation modal state
  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const fetchProductsAndCategories = useCallback(async () => {
    const [productsResponse, categoriesResponse] = await Promise.all([
      keyword.trim()
        ? searchProducts({
            keyword: keyword.trim(),
            page,
            size: PAGE_SIZE,
            sortBy,
            direction,
          })
        : getProducts({ page, size: PAGE_SIZE, sortBy, direction }),
      getCategories(),
    ]);
    return {
      pageData: productsResponse,
      categories: Array.isArray(categoriesResponse) ? categoriesResponse : [],
    };
  }, [keyword, page, sortBy, direction]);

  const {
    data,
    loading,
    error,
    reload: loadProductsAndCategories,
  } = useAsyncResource(fetchProductsAndCategories, {
    errorFallback: 'Failed to load products.',
  });

  const pageData = data?.pageData ?? null;
  const categories = data?.categories || [];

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

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormValues({
      ...EMPTY_FORM,
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
    });
    setFormErrors({});
    setFormSubmitError('');
    setFormOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setFormValues({
      name: product.name || '',
      description: product.description || '',
      price: String(product.price ?? ''),
      stock: String(product.stock ?? 0),
      categoryId: product.categoryId ? String(product.categoryId) : '',
    });
    setFormErrors({});
    setFormSubmitError('');
    setFormOpen(true);
  };

  const validateProductForm = () => {
    const errors = {};
    if (!formValues.name.trim()) {
      errors.name = 'Product name required';
    }
    const priceNum = Number(formValues.price);
    if (!formValues.price || Number.isNaN(priceNum) || priceNum <= 0) {
      errors.price = 'Price must be positive';
    }
    const stockNum = Number(formValues.stock);
    if (
      formValues.stock === '' ||
      Number.isNaN(stockNum) ||
      !Number.isInteger(stockNum) ||
      stockNum < 0
    ) {
      errors.stock = 'Stock cannot be negative';
    }
    if (!formValues.categoryId) {
      errors.categoryId = 'Category is required';
    }
    return errors;
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    setFormErrors({});
    setFormSubmitError('');

    const validationErrors = validateProductForm();
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, formValues);
        notify({
          variant: 'success',
          title: 'Product updated',
          description: `${formValues.name.trim()} has been updated.`,
        });
      } else {
        await createProduct(formValues);
        notify({
          variant: 'success',
          title: 'Product created',
          description: `${formValues.name.trim()} added to catalog.`,
        });
      }
      setFormOpen(false);
      await loadProductsAndCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to save product.');
      setFormSubmitError(parsed.message);
      setFormErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  const openDeleteModal = (product) => {
    setDeletingProduct(product);
    setDeleteError('');
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteProduct(deletingProduct.id);
      notify({
        variant: 'success',
        title: 'Product deleted',
        description: `${deletingProduct.name} was removed from the catalog.`,
      });
      setDeletingProduct(null);
      if (products.length === 1 && currentPage > 0) {
        updateQuery({ page: currentPage - 1 });
      } else {
        await loadProductsAndCategories();
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to delete product.');
      setDeleteError(parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  const products = pageData?.content || [];
  const totalPages = pageData?.totalPages ?? 0;
  const totalElements = pageData?.totalElements ?? 0;
  const currentPage = pageData?.number ?? page;
  const isSearchActive = Boolean(keyword.trim());

  return (
    <div>
      <PageHeader
        title="Products"
        description="Manage catalog items, pricing, category assignments, and initial/available stock."
        actions={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        }
      />

      <Card>
        <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Product Catalog</CardTitle>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  aria-label="Search products"
                  placeholder="Search products..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-9 pr-8 sm:w-64"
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
              <Button type="submit" variant="outline" size="md">
                Search
              </Button>
            </form>

            <Select
              aria-label="Sort products"
              className="sm:w-44"
              value={`${sortBy}:${direction}`}
              onChange={handleSortChange}
            >
              <option value="id:asc">Sort: ID (Asc)</option>
              <option value="id:desc">Sort: ID (Desc)</option>
              <option value="price:asc">Price: Low to High</option>
              <option value="price:desc">Price: High to Low</option>
              <option value="name:asc">Name: A to Z</option>
              <option value="name:desc">Name: Z to A</option>
            </Select>
          </div>
        </CardHeader>

        {loading ? (
          <CardContent>
            <TableSkeleton rows={6} columns={6} label="Loading products..." />
          </CardContent>
        ) : error ? (
          <CardContent>
            <ErrorState message={error} onRetry={loadProductsAndCategories} />
          </CardContent>
        ) : products.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={Package}
              title={isSearchActive ? 'No matching products' : 'No products found'}
              description={
                isSearchActive
                  ? `No products matched "${keyword}".`
                  : 'Create your first product to populate the catalog.'
              }
              action={
                isSearchActive ? (
                  <Button variant="outline" size="sm" onClick={handleClearSearch}>
                    Clear search
                  </Button>
                ) : (
                  <Button size="sm" onClick={openCreateModal}>
                    <Plus className="h-4 w-4" />
                    Add Product
                  </Button>
                )
              }
            />
          </CardContent>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Available Stock</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const stockInfo = getStockBadgeInfo(product.stock);
                  return (
                    <TableRow key={product.id}>
                      <TableCell className="font-mono text-xs text-slate-500">
                        #{product.id}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-slate-900">{product.name}</p>
                        {product.description && (
                          <p className="max-w-xs truncate text-xs text-slate-500">
                            {product.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">
                          {product.categoryName || 'Uncategorized'}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-slate-900">
                        {formatCurrency(product.price)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={stockInfo.variant}>{stockInfo.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`View details for ${product.name}`}
                            onClick={() => setViewingProduct(product)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </Button>
                          <Link
                            to={`/admin/inventory/${product.id}`}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Warehouse className="h-3.5 w-3.5" />
                            Inventory
                          </Link>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`Edit ${product.name}`}
                            onClick={() => openEditModal(product)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => openDeleteModal(product)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <Pagination
              page={currentPage}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={(nextPage) => updateQuery({ page: nextPage })}
            />
          </>
        )}
      </Card>

      {/* Create / Edit Product Modal */}
      <Dialog
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingProduct ? 'Edit Product' : 'Create Product'}
        description={
          editingProduct
            ? 'Updates product fields and adjusts target available inventory.'
            : 'Creates a new product and initializes its inventory record.'
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="product-form"
              loading={saving}
            >
              {editingProduct ? 'Save Changes' : 'Create Product'}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleFormSubmit} className="space-y-4" noValidate>
          {formSubmitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{formSubmitError}</span>
            </div>
          )}

          <Input
            label="Product Name"
            name="name"
            placeholder="e.g. Wireless Keyboard"
            value={formValues.name}
            onChange={(e) => setFormValues((p) => ({ ...p, name: e.target.value }))}
            error={formErrors.name}
            required
          />

          <Textarea
            label="Description"
            name="description"
            placeholder="Product specifications or summary"
            value={formValues.description}
            onChange={(e) =>
              setFormValues((p) => ({ ...p, description: e.target.value }))
            }
            error={formErrors.description}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Price (INR)"
              name="price"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="999.00"
              value={formValues.price}
              onChange={(e) => setFormValues((p) => ({ ...p, price: e.target.value }))}
              error={formErrors.price}
              required
            />

            <Input
              label={editingProduct ? 'Available Stock' : 'Initial Stock'}
              name="stock"
              type="number"
              min="0"
              step="1"
              placeholder="25"
              value={formValues.stock}
              onChange={(e) => setFormValues((p) => ({ ...p, stock: e.target.value }))}
              error={formErrors.stock}
              required
            />
          </div>

          <Select
            label="Category"
            name="categoryId"
            value={formValues.categoryId}
            onChange={(e) =>
              setFormValues((p) => ({ ...p, categoryId: e.target.value }))
            }
            error={formErrors.categoryId}
            required
          >
            <option value="">Select a category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
          {categories.length === 0 && (
            <p className="text-xs text-amber-700">
              No categories available. Create a category first in Categories.
            </p>
          )}
        </form>
      </Dialog>

      {/* Product Details Modal */}
      <Dialog
        open={Boolean(viewingProduct)}
        onClose={() => setViewingProduct(null)}
        title={viewingProduct?.name || 'Product Details'}
        description={`Product ID #${viewingProduct?.id ?? ''}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setViewingProduct(null)}>
              Close
            </Button>
            {viewingProduct && (
              <Link
                to={`/admin/inventory/${viewingProduct.id}`}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Warehouse className="h-4 w-4" />
                Manage Inventory
              </Link>
            )}
          </>
        }
      >
        {viewingProduct && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Category</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {viewingProduct.categoryName} (ID #{viewingProduct.categoryId})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Price</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {formatCurrency(viewingProduct.price)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Available Stock</dt>
              <dd className="mt-1 font-medium text-slate-900">
                {viewingProduct.stock}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">Description</dt>
              <dd className="mt-1 text-slate-700">
                {viewingProduct.description || 'No description provided.'}
              </dd>
            </div>
          </dl>
        )}
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deletingProduct)}
        onClose={() => !deleting && setDeletingProduct(null)}
        title="Delete Product"
        description="This action permanently removes the product and its inventory record."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingProduct(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              Delete Product
            </Button>
          </>
        }
      >
        {deletingProduct && (
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Are you sure you want to delete{' '}
              <strong className="text-slate-900">{deletingProduct.name}</strong> (ID #
              {deletingProduct.id})?
            </p>
            <p className="text-xs text-slate-500">
              Note: Products with reserved stock, cart references, order history, or
              inventory movement logs cannot be deleted.
            </p>
            {deleteError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{deleteError}</span>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
