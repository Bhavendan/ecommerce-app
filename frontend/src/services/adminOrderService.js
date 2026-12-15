import apiClient from './apiClient';

export async function getAllAdminOrders() {
  const response = await apiClient.get('/admin/orders');
  return response.data;
}

export async function getAdminOrderById(orderId) {
  const response = await apiClient.get(`/admin/orders/${orderId}`);
  return response.data;
}

export async function updateAdminOrderStatus(orderId, status) {
  const response = await apiClient.put(`/admin/orders/${orderId}/status/${status}`);
  return response.data;
}
