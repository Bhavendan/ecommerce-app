import axios from 'axios';
import { clearStoredToken, getStoredToken } from '../utils/authStorage';
import { isTokenExpired } from '../utils/jwt';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

const PUBLIC_AUTH_PATHS = ['/public/login', '/public/register'];

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const requestUrl = config.url || '';
    const isPublicAuthRequest = PUBLIC_AUTH_PATHS.some((path) =>
      requestUrl.startsWith(path)
    );

    if (isPublicAuthRequest) {
      return config;
    }

    const token = getStoredToken();
    if (!token) {
      return config;
    }

    if (isTokenExpired(token)) {
      clearStoredToken();
      unauthorizedHandler?.('Your session has expired. Please sign in again.');
      const expiredError = new axios.AxiosError(
        'Session expired',
        'ERR_TOKEN_EXPIRED',
        config
      );
      return Promise.reject(expiredError);
    }

    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isLoginRequest = requestUrl.startsWith('/public/login');
    const status = error.response?.status;

    if (status === 401 && !isLoginRequest) {
      clearStoredToken();
      unauthorizedHandler?.('Your session is invalid or has expired. Please sign in again.');
    }

    return Promise.reject(error);
  }
);

export default apiClient;
