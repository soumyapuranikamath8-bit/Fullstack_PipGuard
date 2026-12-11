import api from './axios.js';

export const searchStocks = (query, exchange, config = {}) =>
  api
    .get('/api/market/search', { params: { q: query, exchange }, ...config })
    .then((response) => response.data);

export const getStockSeries = (symbol, exchange, config = {}) =>
  api
    .get('/api/market/series', { params: { symbol, exchange }, ...config })
    .then((response) => response.data);

export const getWatchlist = () =>
  api.get('/api/market/watchlist').then((response) => response.data);

export const addWatchlistItem = (item) =>
  api.post('/api/market/watchlist', item).then((response) => response.data);

export const removeWatchlistItem = (item) =>
  api
    .delete(`/api/market/watchlist/${encodeURIComponent(item.micCode)}/${encodeURIComponent(item.symbol)}`)
    .then((response) => response.data);
