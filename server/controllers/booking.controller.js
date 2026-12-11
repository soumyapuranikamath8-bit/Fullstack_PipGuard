import mongoose from 'mongoose';
import { z } from 'zod';

import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import TutorProfile from '../models/TutorProfile.js';

export const bookingSchema = z.object({
  tutorId: z.string().refine((value) => mongoose.Types.ObjectId.isValid(value), 'Invalid tutor.'),
  startsAt: z.string().datetime().transform((value) => new Date(value)),
}).strict();

export const bookingReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(2000),
}).strict();

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

export const createBooking = async (req, res) => {
  const { tutorId, startsAt } = req.validatedBody;

  try {
    const tutor = await TutorProfile.findOne({ _id: tutorId, isActive: true });
    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor is no longer available.' });
    }

    if (startsAt <= new Date()) {
      return res.status(400).json({ success: false, message: 'Choose a future session time.' });
    }

    const slot = tutor.availabilitySlots.find(
      (candidate) => candidate.startsAt.getTime() === startsAt.getTime()
    );
    if (!slot) {
      return res.status(409).json({ success: false, message: 'That session time is no longer available.' });
    }

    const booking = await Booking.create({
      user: req.user._id,
      tutor: tutor._id,
      tutorName: tutor.name,
      tutorPhotoUrl: tutor.photoUrl,
      startsAt,
      durationMinutes: slot.durationMinutes,
      sessionFee: tutor.sessionFee,
    });

    return res.status(201).json({ success: true, booking });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'That session time has just been booked. Choose another slot.' });
    }

    console.error('Tutor booking create error:', error);
    return res.status(500).json({ success: false, message: 'Unable to create this booking.' });
  }
};

export const listMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ user: req.user._id })
      .sort({ startsAt: -1 })
      .lean();
    const reviewedIds = await Review.find({ booking: { $in: bookings.map((booking) => booking._id) } })
      .distinct('booking');
    const reviewed = new Set(reviewedIds.map(String));

    return res.status(200).json({
      success: true,
      bookings: bookings.map((booking) => ({
        ...booking,
        hasReviewed: reviewed.has(String(booking._id)),
      })),
    });
  } catch (error) {
    console.error('Tutor booking list error:', error);
    return res.status(500).json({ success: false, message: 'Unable to load your bookings.' });
  }
};

export const getBooking = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
  }

  try {
    const filter = { _id: req.params.id };
    if (req.user.role !== 'admin') filter.user = req.user._id;

    const booking = await Booking.findOne(filter).lean();
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }

    const hasReviewed = Boolean(await Review.exists({ booking: booking._id }));
    return res.status(200).json({
      success: true,
      booking: { ...booking, hasReviewed },
    });
  } catch (error) {
    console.error('Tutor booking detail error:', error);
    return res.status(500).json({ success: false, message: 'Unable to load this booking.' });
  }
};

export const createBookingReview = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid booking ID.' });
  }

  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found.' });
    }
    if (booking.status === 'cancelled' || booking.startsAt > new Date()) {
      return res.status(409).json({ success: false, message: 'A review is available after the session is complete.' });
    }
    if (await Review.exists({ booking: booking._id })) {
      return res.status(409).json({ success: false, message: 'You have already reviewed this session.' });
    }

    const review = await Review.create({
      tutor: booking.tutor,
      user: req.user._id,
      booking: booking._id,
      ...req.validatedBody,
    });

    return res.status(201).json({ success: true, review });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'You have already reviewed this session.' });
    }

    console.error('Tutor review create error:', error);
    return res.status(500).json({ success: false, message: 'Unable to save this review.' });
  }
};