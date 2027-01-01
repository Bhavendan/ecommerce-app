import apiClient from './apiClient';

export async function getProducts({
  page = 0,
  size = 8,
  sortBy = 'id',
  direction = 'asc',
  categoryId,
} = {}) {
  const params = { page, size, sortBy, direction };
  if (categoryId !== undefined && categoryId !== null && categoryId !== '') {
    params.categoryId = categoryId;
  }
  const response = await apiClient.get('/products', { params });
  return response.data;
}

export async function getProductById(id) {
  const response = await apiClient.get(`/products/${id}`);
  return response.data;
}

export async function searchProducts({
  keyword,
  page = 0,
  size = 8,
  sortBy = 'id',
  direction = 'asc',
  categoryId,
} = {}) {
  const params = { keyword, page, size, sortBy, direction };
  if (categoryId !== undefined && categoryId !== null && categoryId !== '') {
    params.categoryId = categoryId;
  }
  const response = await apiClient.get('/products/search', { params });
  return response.data;
}

export async function createProduct(payload) {
  const response = await apiClient.post('/admin/products', {
    name: payload.name,
    description: payload.description || '',
    price: Number(payload.price),
    stock: Number(payload.stock),
    categoryId: Number(payload.categoryId),
  });
  return response.data;
}

export async function updateProduct(id, payload) {
  const response = await apiClient.put(`/admin/products/${id}`, {
    name: payload.name,
    description: payload.description || '',
    price: Number(payload.price),
    stock: Number(payload.stock),
    categoryId: Number(payload.categoryId),
  });
  return response.data;
}

export async function deleteProduct(id) {
  await apiClient.delete(`/admin/products/${id}`);
}
