import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');

export const apiBaseUrl = configuredApiUrl ||
  (import.meta.env.DEV ? 'http://localhost:5000' : window.location.origin);

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

export default api;