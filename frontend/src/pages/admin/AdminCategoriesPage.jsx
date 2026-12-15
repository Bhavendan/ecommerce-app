import { useCallback, useState } from 'react';
import { AlertCircle, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import {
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableSkeleton,
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from '../../services/categoryService';
import { parseApiError } from '../../utils/errorUtils';

export function AdminCategoriesPage() {
  useDocumentTitle('Categories · Admin');

  const { notify } = useToast();

  // Create / Rename modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState('');
  const [formSubmitError, setFormSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const fetchCategories = useCallback(async () => {
    const data = await getCategories();
    return Array.isArray(data) ? data : [];
  }, []);

  const {
    data: categoriesData,
    loading,
    error,
    reload: loadCategories,
  } = useAsyncResource(fetchCategories, {
    initialData: [],
    errorFallback: 'Failed to load categories.',
  });

  const categories = categoriesData || [];

  const openCreateModal = () => {
    setEditingCategory(null);
    setNameInput('');
    setNameError('');
    setFormSubmitError('');
    setFormOpen(true);
  };

  const openRenameModal = (category) => {
    setEditingCategory(category);
    setNameInput(category.name || '');
    setNameError('');
    setFormSubmitError('');
    setFormOpen(true);
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();
    setNameError('');
    setFormSubmitError('');

    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Category name is required.');
      return;
    }

    setSaving(true);
    try {
      if (editingCategory) {
        await updateCategory(editingCategory.id, { name: trimmed });
        notify({
          variant: 'success',
          title: 'Category renamed',
          description: `Category updated to "${trimmed}".`,
        });
      } else {
        await createCategory({ name: trimmed });
        notify({
          variant: 'success',
          title: 'Category created',
          description: `"${trimmed}" is now available.`,
        });
      }
      setFormOpen(false);
      await loadCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to save category.');
      setFormSubmitError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  const openDeleteModal = (category) => {
    setDeletingCategory(category);
    setDeleteError('');
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCategory(deletingCategory.id);
      notify({
        variant: 'success',
        title: 'Category deleted',
        description: `"${deletingCategory.name}" has been deleted.`,
      });
      setDeletingCategory(null);
      await loadCategories();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to delete category.');
      setDeleteError(parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Organize products into unique catalog categories."
        actions={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Category
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>All Categories</CardTitle>
        </CardHeader>

        {loading ? (
          <CardContent>
            <TableSkeleton rows={5} columns={3} label="Loading categories..." />
          </CardContent>
        ) : error ? (
          <CardContent>
            <ErrorState message={error} onRetry={loadCategories} />
          </CardContent>
        ) : categories.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={FolderTree}
              title="No categories found"
              description="Create a category before adding products to the catalog."
              action={
                <Button size="sm" onClick={openCreateModal}>
                  <Plus className="h-4 w-4" />
                  New Category
                </Button>
              }
            />
          </CardContent>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Category Name</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell className="font-mono text-xs text-slate-500">
                    #{category.id}
                  </TableCell>
                  <TableCell className="font-medium text-slate-900">
                    {category.name}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`Rename ${category.name}`}
                        onClick={() => openRenameModal(category)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Rename
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        aria-label={`Delete ${category.name}`}
                        onClick={() => openDeleteModal(category)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Create / Rename Category Dialog */}
      <Dialog
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingCategory ? 'Rename Category' : 'Create Category'}
        description="Category names must be unique across the catalog."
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
            <Button type="submit" form="category-form" loading={saving}>
              {editingCategory ? 'Save Name' : 'Create Category'}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSaveCategory} className="space-y-4" noValidate>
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
            label="Category Name"
            name="name"
            placeholder="e.g. Electronics"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            error={nameError}
            required
          />
        </form>
      </Dialog>

      {/* Delete Category Dialog */}
      <Dialog
        open={Boolean(deletingCategory)}
        onClose={() => !deleting && setDeletingCategory(null)}
        title="Delete Category"
        description="Categories that contain products cannot be deleted."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingCategory(null)}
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
              Delete Category
            </Button>
          </>
        }
      >
        {deletingCategory && (
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Are you sure you want to delete{' '}
              <strong className="text-slate-900">{deletingCategory.name}</strong> (ID #
              {deletingCategory.id})?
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
