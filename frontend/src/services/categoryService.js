import apiClient from './apiClient';

export async function getCategories() {
  const response = await apiClient.get('/categories');
  return response.data;
}

export async function getCategoryById(id) {
  const response = await apiClient.get(`/categories/${id}`);
  return response.data;
}

export async function createCategory(payload) {
  const response = await apiClient.post('/admin/categories', {
    name: payload.name,
  });
  return response.data;
}

export async function updateCategory(id, payload) {
  const response = await apiClient.put(`/admin/categories/${id}`, {
    name: payload.name,
  });
  return response.data;
}

export async function deleteCategory(id) {
  await apiClient.delete(`/admin/categories/${id}`);
}
