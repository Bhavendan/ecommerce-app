import apiClient from './apiClient';
import { isTokenExpired, isValidJwtFormat, parseTokenSession } from '../utils/jwt';

export async function loginUser({ email, password }) {
  const response = await apiClient.post('/public/login', { email, password }, {
    // Backend returns raw JWT text/plain
    responseType: 'text',
    transformResponse: [(data) => data],
  });

  const rawToken = typeof response.data === 'string' ? response.data.trim() : '';

  if (!isValidJwtFormat(rawToken) || isTokenExpired(rawToken)) {
    throw new Error('Received an invalid or expired authentication token from server.');
  }

  const session = parseTokenSession(rawToken);
  if (!session) {
    throw new Error('Authentication token is missing required subject claims.');
  }

  return { token: rawToken, session };
}

export async function registerUser({ name, email, password }) {
  const response = await apiClient.post('/public/register', {
    name,
    email,
    password,
  });

  return response.data;
}
