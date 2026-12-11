import api from './axios.js';

export const getJournal = (params, config = {}) =>
  api.get('/api/journal', { params, ...config }).then((response) => response.data);

export const createJournalEntry = (entry) =>
  api.post('/api/journal', entry).then((response) => response.data);

export const syncForexPracticeTrades = (trades) =>
  api.post('/api/journal/forex-practice/sync', { trades }).then((response) => response.data);

export const updateJournalEntry = (id, entry) =>
  api.put(`/api/journal/${id}`, entry).then((response) => response.data);

export const deleteJournalEntry = (id) =>
  api.delete(`/api/journal/${id}`).then((response) => response.data);
