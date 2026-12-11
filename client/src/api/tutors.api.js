import api from './axios.js';

export const getTutors = (filters = {}) =>
  api.get('/api/tutors', { params: filters }).then((response) => response.data);

export const getTutor = (id) =>
  api.get(`/api/tutors/${id}`).then((response) => response.data);

export const getMyTutorBookings = () =>
  api.get('/api/bookings/mine').then((response) => response.data);

export const getTutorBooking = (id) =>
  api.get(`/api/bookings/${id}`).then((response) => response.data);

export const createTutorBooking = (tutorId, startsAt) =>
  api.post('/api/bookings', { tutorId, startsAt }).then((response) => response.data);

export const createTutorReview = (bookingId, review) =>
  api.post(`/api/bookings/${bookingId}/review`, review).then((response) => response.data);

export const getAdminTutors = () =>
  api.get('/api/admin/tutors').then((response) => response.data);

export const createTutor = (tutor) =>
  api.post('/api/admin/tutors', tutor).then((response) => response.data);

export const updateTutor = (id, tutor) =>
  api.put(`/api/admin/tutors/${id}`, tutor).then((response) => response.data);

export const removeTutor = (id) =>
  api.delete(`/api/admin/tutors/${id}`).then((response) => response.data);