import apiClient from './apiClient';

export async function getAdminUsers({
  page = 0,
  size = 10,
  sortBy = 'id',
  direction = 'asc',
} = {}) {
  const response = await apiClient.get('/admin/users', {
    params: { page, size, sortBy, direction },
  });
  return response.data;
}

export async function getAdminUserById(id) {
  const response = await apiClient.get(`/admin/users/${id}`);
  return response.data;
}

export async function updateAdminUser(id, payload) {
  const body = {
    name: payload.name,
    email: payload.email,
    role: payload.role,
  };
  if (payload.password && payload.password.trim()) {
    body.password = payload.password;
  }
  const response = await apiClient.put(`/admin/users/${id}`, body);
  return response.data;
}

export async function deleteAdminUser(id) {
  await apiClient.delete(`/admin/users/${id}`);
}
