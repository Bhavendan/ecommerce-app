import apiClient from './apiClient';

export async function getAllInventory({
  page = 0,
  size = 10,
  lowStock = false,
} = {}) {
  const response = await apiClient.get('/admin/inventory', {
    params: { page, size, lowStock },
  });
  return response.data;
}

export async function getInventoryByProductId(productId) {
  const response = await apiClient.get(`/admin/inventory/${productId}`);
  return response.data;
}

export async function adjustAvailableQuantity(productId, availableQuantity) {
  const response = await apiClient.put(
    `/admin/inventory/${productId}/available-quantity`,
    { availableQuantity: Number(availableQuantity) }
  );
  return response.data;
}

export async function getInventoryMovements(
  productId,
  { page = 0, size = 20, sort = 'createdAt,desc' } = {}
) {
  const response = await apiClient.get(`/admin/inventory/${productId}/movements`, {
    params: { page, size, sort },
  });
  return response.data;
}
