import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tutor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TutorProfile',
      required: true,
      index: true,
    },
    tutorName: {
      type: String,
      required: true,
      trim: true,
    },
    tutorPhotoUrl: {
      type: String,
      default: '',
    },
    startsAt: {
      type: Date,
      required: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 240,
    },
    sessionFee: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      enum: ['confirmed', 'completed', 'cancelled'],
      default: 'confirmed',
      required: true,
    },
  },
  { timestamps: true }
);

bookingSchema.index(
  { tutor: 1, startsAt: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'confirmed' },
  }
);

const Booking = mongoose.model('Booking', bookingSchema);

export default Booking;