import axios from 'axios';

export const apiBaseUrl = import.meta.env.DEV
  ? import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '') || 'http://localhost:5000'
  : window.location.origin;

const api = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
});

export default api;