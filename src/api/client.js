import axios from 'axios';
import {
  clearAdminToken,
  clearClientToken,
  getAdminToken,
  getClientToken,
} from '../utils/auth';

const baseURL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const CLIENT_AUTH_RE = /^\/client-auth(\/|$)/;

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const url = String(config.url || '');
  const isClientAuthRoute = CLIENT_AUTH_RE.test(url);
  const token = isClientAuthRoute ? getClientToken() : getAdminToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || '');
    if (status === 401) {
      if (CLIENT_AUTH_RE.test(url) && !url.startsWith('/client-auth/login')) {
        clearClientToken();
      } else if (!CLIENT_AUTH_RE.test(url) && !url.startsWith('/admin/login')) {
        clearAdminToken();
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.error) {
    return err.response.data.error;
  }
  if (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error') {
    return 'Cannot reach the backend server. Make sure the API server is running.';
  }
  return err?.message || fallback;
}

export default api;
