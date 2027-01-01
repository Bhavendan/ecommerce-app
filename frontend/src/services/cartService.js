import apiClient from './apiClient';

export async function getCart() {
  const response = await apiClient.get('/cart');
  return response.data;
}

export async function addToCart({ productId, quantity = 1 }) {
  const response = await apiClient.post('/cart/add', null, {
    params: { productId, quantity },
  });
  return response.data;
}

export async function updateCartItemQuantity(cartItemId, quantity) {
  const response = await apiClient.put(`/cart/items/${cartItemId}`, {
    quantity: Number(quantity),
  });
  return response.data;
}

export async function removeCartItem(cartItemId) {
  await apiClient.delete(`/cart/remove/${cartItemId}`);
}

export async function clearCart() {
  await apiClient.delete('/cart/clear');
}
