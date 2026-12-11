import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';
import {
  bookingReviewSchema,
  bookingSchema,
  createBooking,
  createBookingReview,
  getBooking,
  listMyBookings,
} from '../controllers/booking.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/mine', listMyBookings);
router.post('/', validate(bookingSchema), createBooking);
router.post('/:id/review', validate(bookingReviewSchema), createBookingReview);
router.get('/:id', getBooking);

export default router;