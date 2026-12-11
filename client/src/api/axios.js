import axios from 'axios';

export const apiBaseUrl = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:5000' : '');

const api = axios.create({
  baseURL: apiBaseUrl || undefined,
  withCredentials: true,
});

export default api;