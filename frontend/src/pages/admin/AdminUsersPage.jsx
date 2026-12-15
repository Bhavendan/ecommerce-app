import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, Eye, Pencil, Trash2, Users } from 'lucide-react';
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
} from '../../components/ui';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useToast } from '../../hooks/useToast';
import {
  deleteAdminUser,
  getAdminUserById,
  getAdminUsers,
  updateAdminUser,
} from '../../services/userService';
import { parseApiError } from '../../utils/errorUtils';

const PAGE_SIZE = 10;

export function AdminUsersPage() {
  useDocumentTitle('Users · Admin');

  const [searchParams, setSearchParams] = useSearchParams();
  const { notify } = useToast();

  const page = Math.max(0, Number.parseInt(searchParams.get('page') || '0', 10) || 0);
  const sortBy = searchParams.get('sortBy') || 'id';
  const direction = searchParams.get('direction') || 'asc';

  // View user modal
  const [viewingUser, setViewingUser] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Edit user modal
  const [editingUser, setEditingUser] = useState(null);
  const [editValues, setEditValues] = useState({
    name: '',
    email: '',
    role: 'USER',
    password: '',
  });
  const [editFieldErrors, setEditFieldErrors] = useState({});
  const [editSubmitError, setEditSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete confirmation modal
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(
    () =>
      getAdminUsers({
        page,
        size: PAGE_SIZE,
        sortBy,
        direction,
      }),
    [page, sortBy, direction]
  );

  const {
    data: pageData,
    loading,
    error,
    reload: loadUsers,
  } = useAsyncResource(fetchUsers, {
    errorFallback: 'Failed to load users.',
  });

  const updateQuery = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      next.set(key, String(value));
    });
    setSearchParams(next);
  };

  const handleSortChange = (event) => {
    const [nextSortBy, nextDirection] = event.target.value.split(':');
    updateQuery({ sortBy: nextSortBy, direction: nextDirection, page: 0 });
  };

  const handleViewUser = async (userId) => {
    setLoadingDetail(true);
    try {
      const detail = await getAdminUserById(userId);
      setViewingUser(detail);
    } catch (err) {
      const parsed = parseApiError(err, 'Unable to load user details.');
      notify({
        variant: 'error',
        title: 'User lookup failed',
        description: parsed.message,
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setEditValues({
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'USER',
      password: '',
    });
    setEditFieldErrors({});
    setEditSubmitError('');
  };

  const validateEditForm = () => {
    const errors = {};
    if (!editValues.name.trim()) {
      errors.name = 'Name required';
    }
    if (!editValues.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editValues.email.trim())) {
      errors.email = 'Invalid email';
    }
    return errors;
  };

  const handleSaveUser = async (event) => {
    event.preventDefault();
    setEditFieldErrors({});
    setEditSubmitError('');

    const validationErrors = validateEditForm();
    if (Object.keys(validationErrors).length > 0) {
      setEditFieldErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      await updateAdminUser(editingUser.id, {
        name: editValues.name.trim(),
        email: editValues.email.trim(),
        role: editValues.role,
        password: editValues.password,
      });
      notify({
        variant: 'success',
        title: 'User updated',
        description: `${editValues.name.trim()} has been updated.`,
      });
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to update user.');
      setEditSubmitError(parsed.message);
      setEditFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingUser) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteAdminUser(deletingUser.id);
      notify({
        variant: 'success',
        title: 'User deleted',
        description: `${deletingUser.email} was removed.`,
      });
      setDeletingUser(null);
      if (users.length === 1 && currentPage > 0) {
        updateQuery({ page: currentPage - 1 });
      } else {
        await loadUsers();
      }
    } catch (err) {
      const parsed = parseApiError(err, 'Failed to delete user.');
      setDeleteError(parsed.message);
    } finally {
      setDeleting(false);
    }
  };

  const users = pageData?.content || [];
  const totalPages = pageData?.totalPages ?? 0;
  const totalElements = pageData?.totalElements ?? 0;
  const currentPage = pageData?.number ?? page;

  return (
    <div>
      <PageHeader
        title="Users"
        description="View registered accounts, manage roles, and update user details."
      />

      <Card>
        <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>User Directory ({totalElements})</CardTitle>
          <Select
            aria-label="Sort users"
            className="sm:w-44"
            value={`${sortBy}:${direction}`}
            onChange={handleSortChange}
          >
            <option value="id:asc">Sort: ID (Asc)</option>
            <option value="id:desc">Sort: ID (Desc)</option>
            <option value="name:asc">Name (A-Z)</option>
            <option value="email:asc">Email (A-Z)</option>
            <option value="role:asc">Role (A-Z)</option>
          </Select>
        </CardHeader>

        {loading ? (
          <CardContent>
            <TableSkeleton rows={5} columns={5} label="Loading users..." />
          </CardContent>
        ) : error ? (
          <CardContent>
            <ErrorState message={error} onRetry={loadUsers} />
          </CardContent>
        ) : users.length === 0 ? (
          <CardContent>
            <EmptyState
              icon={Users}
              title="No users found"
              description="Registered user accounts will appear here."
            />
          </CardContent>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="font-mono text-xs text-slate-500">
                      #{user.id}
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">
                      {user.name}
                    </TableCell>
                    <TableCell className="text-slate-600">{user.email}</TableCell>
                    <TableCell>
                      <Badge
                        variant={user.role === 'ADMIN' ? 'info' : 'neutral'}
                      >
                        {user.role || 'UNSET'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={loadingDetail}
                          aria-label={`View ${user.email}`}
                          onClick={() => handleViewUser(user.id)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Edit ${user.email}`}
                          onClick={() => openEditModal(user)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          aria-label={`Delete ${user.email}`}
                          onClick={() => {
                            setDeleteError('');
                            setDeletingUser(user);
                          }}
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

            <Pagination
              page={currentPage}
              totalPages={totalPages}
              totalElements={totalElements}
              onPageChange={(nextPage) => updateQuery({ page: nextPage })}
            />
          </>
        )}
      </Card>

      {/* View User Details Modal */}
      <Dialog
        open={Boolean(viewingUser)}
        onClose={() => setViewingUser(null)}
        title={viewingUser?.name || 'User Details'}
        description={`User ID #${viewingUser?.id ?? ''}`}
        footer={
          <Button variant="outline" onClick={() => setViewingUser(null)}>
            Close
          </Button>
        }
      >
        {viewingUser && (
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Full Name</dt>
              <dd className="mt-1 font-medium text-slate-900">{viewingUser.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Role</dt>
              <dd className="mt-1">
                <Badge variant={viewingUser.role === 'ADMIN' ? 'info' : 'neutral'}>
                  {viewingUser.role || 'UNSET'}
                </Badge>
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="mt-1 font-medium text-slate-900">{viewingUser.email}</dd>
            </div>
          </dl>
        )}
      </Dialog>

      {/* Edit User Modal */}
      <Dialog
        open={Boolean(editingUser)}
        onClose={() => !saving && setEditingUser(null)}
        title={`Edit User #${editingUser?.id ?? ''}`}
        description="Update user account details and role."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingUser(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" form="edit-user-form" loading={saving}>
              Save Changes
            </Button>
          </>
        }
      >
        <form id="edit-user-form" onSubmit={handleSaveUser} className="space-y-4" noValidate>
          {editSubmitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{editSubmitError}</span>
            </div>
          )}

          <Input
            label="Full Name"
            name="name"
            value={editValues.name}
            onChange={(e) => setEditValues((p) => ({ ...p, name: e.target.value }))}
            error={editFieldErrors.name}
            required
          />

          <Input
            label="Email Address"
            name="email"
            type="email"
            value={editValues.email}
            onChange={(e) => setEditValues((p) => ({ ...p, email: e.target.value }))}
            error={editFieldErrors.email}
            required
          />

          <Select
            label="Role"
            name="role"
            value={editValues.role}
            onChange={(e) => setEditValues((p) => ({ ...p, role: e.target.value }))}
          >
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </Select>

          <Input
            label="New Password (Optional)"
            name="password"
            type="password"
            placeholder="Leave blank to keep current password"
            value={editValues.password}
            onChange={(e) => setEditValues((p) => ({ ...p, password: e.target.value }))}
          />
        </form>
      </Dialog>

      {/* Delete User Confirmation Modal */}
      <Dialog
        open={Boolean(deletingUser)}
        onClose={() => !deleting && setDeletingUser(null)}
        title="Delete User Account"
        description="This permanently deletes the user and any cascaded cart or order records."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingUser(null)}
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
              Delete User
            </Button>
          </>
        }
      >
        {deletingUser && (
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Are you sure you want to delete{' '}
              <strong className="text-slate-900">{deletingUser.email}</strong> (ID #
              {deletingUser.id})?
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
