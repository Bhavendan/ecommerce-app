import apiClient from './apiClient';

export async function placeOrder(shippingAddress) {
  const response = await apiClient.post('/orders/place', {
    recipient: shippingAddress.recipient,
    phone: shippingAddress.phone,
    addressLine1: shippingAddress.addressLine1,
    addressLine2: shippingAddress.addressLine2 || '',
    city: shippingAddress.city,
    state: shippingAddress.state,
    postalCode: shippingAddress.postalCode,
    country: shippingAddress.country,
  });
  return response.data;
}

export async function getUserOrders() {
  const response = await apiClient.get('/orders');
  return response.data;
}

export async function getOrderById(orderId) {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response.data;
}

export async function cancelOrder(orderId) {
  await apiClient.delete(`/orders/${orderId}`);
}
