import Booking from '../models/Booking.js';

export const getOpenTutorSlots = async (tutor, now = new Date()) => {
  const slots = (tutor.availabilitySlots || [])
    .filter((slot) => slot.startsAt > now)
    .sort((first, second) => first.startsAt - second.startsAt);

  if (!slots.length) return [];

  const bookings = await Booking.find({
    tutor: tutor._id,
    status: 'confirmed',
    startsAt: { $in: slots.map((slot) => slot.startsAt) },
  }).select('startsAt').lean();

  const bookedTimes = new Set(bookings.map((booking) => new Date(booking.startsAt).getTime()));

  return slots.filter((slot) => !bookedTimes.has(new Date(slot.startsAt).getTime()));
};
