import api from './axios.js';

export const getForexSeries = (pair, interval, config = {}) =>
  api
    .get('/api/forex/series', { params: { pair, interval }, ...config })
    .then((response) => response.data);

export const getForexQuotes = (pairs) =>
  api
    .get('/api/forex/quotes', { params: { pairs: pairs.join(',') } })
    .then((response) => response.data);

export const getForexWatchlist = () =>
  api.get('/api/forex/watchlist').then((response) => response.data);

export const getForexWatchlistQuotes = () =>
  api.get('/api/forex/watchlist/quotes').then((response) => response.data);

export const addForexWatchlistItem = (pair) =>
  api.post('/api/forex/watchlist', { pair }).then((response) => response.data);

export const removeForexWatchlistItem = (pair) => {
  const [base, quote] = pair.split('/');
  return api
    .delete(`/api/forex/watchlist/${encodeURIComponent(base)}/${encodeURIComponent(quote)}`)
    .then((response) => response.data);
};
