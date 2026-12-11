import mongoose from 'mongoose';

const availabilitySlotSchema = new mongoose.Schema(
  {
    startsAt: {
      type: Date,
      required: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 15,
      max: 240,
      default: 60,
    },
  },
  { _id: false }
);

const tutorProfileSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    photoUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2048,
    },
    experienceYears: {
      type: Number,
      required: true,
      min: 0,
      max: 80,
    },
    expertise: {
      type: [String],
      required: true,
      validate: {
        validator: (areas) => areas.length > 0 && areas.length <= 12,
        message: 'A tutor must have between 1 and 12 expertise areas.',
      },
    },
    bio: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2500,
    },
    sessionFee: {
      type: Number,
      required: true,
      min: 1,
    },
    availabilitySlots: {
      type: [availabilitySlotSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

tutorProfileSchema.index({ isActive: 1, sessionFee: 1, experienceYears: 1 });

const TutorProfile = mongoose.model('TutorProfile', tutorProfileSchema);

export default TutorProfile;