import mongoose from 'mongoose';
import { z } from 'zod';

import Review from '../models/Review.js';
import TutorProfile from '../models/TutorProfile.js';
import { getOpenTutorSlots } from '../services/tutorAvailability.service.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const availabilitySlotSchema = z.object({
  startsAt: z.string().datetime().transform((value) => new Date(value)),
  durationMinutes: z.number().int().min(15).max(240).default(60),
}).strict();

export const tutorProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    photoUrl: z.union([z.string().url().max(2048), z.literal('')]).default(''),
    experienceYears: z.number().min(0).max(80),
    expertise: z
      .array(z.string().trim().min(2).max(80))
      .min(1)
      .max(12)
      .transform((areas) => [...new Set(areas)]),
    bio: z.string().trim().min(30).max(2500),
    sessionFee: z.number().positive().max(1_000_000),
    availabilitySlots: z.array(availabilitySlotSchema).max(100).default([]),
  })
  .strict()
  .refine(
    (profile) =>
      new Set(profile.availabilitySlots.map((slot) => slot.startsAt.getTime())).size ===
      profile.availabilitySlots.length,
    {
      path: ['availabilitySlots'],
      message: 'A tutor cannot have duplicate session times.',
    }
  )
  .refine(
    (profile) => {
      const sortedSlots = [...profile.availabilitySlots].sort(
        (first, second) => first.startsAt - second.startsAt
      );

      return sortedSlots.every((slot, index) => {
        if (index === 0) return true;
        const previousSlot = sortedSlots[index - 1];
        const previousEnd =
          previousSlot.startsAt.getTime() + previousSlot.durationMinutes * 60_000;
        return previousEnd <= slot.startsAt.getTime();
      });
    },
    {
      path: ['availabilitySlots'],
      message: 'A tutor cannot publish overlapping session times.',
    }
  );

const listTutorFilterSchema = z.object({
  search: z.string().trim().max(80).optional(),
  expertise: z.string().trim().max(80).optional(),
  minExperience: z.coerce.number().min(0).max(80).optional(),
  maxFee: z.coerce.number().positive().max(1_000_000).optional(),
}).strict();

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

const getReviewStats = async (tutorIds) => {
  if (!tutorIds.length) return new Map();

  const rows = await Review.aggregate([
    { $match: { tutor: { $in: tutorIds } } },
    {
      $group: {
        _id: '$tutor',
        averageRating: { $avg: '$rating' },
        reviewCount: { $sum: 1 },
      },
    },
  ]);

  return new Map(rows.map((row) => [
    String(row._id),
    {
      averageRating: Math.round(row.averageRating * 10) / 10,
      reviewCount: row.reviewCount,
    },
  ]));
};

const sendTutorError = (res, error, action) => {
  console.error(`Tutor ${action} error:`, error);
  return res.status(500).json({ success: false, message: `Unable to ${action} tutor profiles.` });
};

export const listTutors = async (req, res) => {
  const filters = listTutorFilterSchema.safeParse(req.query);
  if (!filters.success) {
    return res.status(400).json({ success: false, message: 'Invalid tutor filters.' });
  }

  try {
    const query = { isActive: true };
    const { search, expertise, minExperience, maxFee } = filters.data;

    if (expertise) query.expertise = new RegExp(escapeRegex(expertise), 'i');
    if (minExperience != null) query.experienceYears = { $gte: minExperience };
    if (maxFee != null) query.sessionFee = { $lte: maxFee };
    if (search) {
      const matcher = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: matcher }, { bio: matcher }, { expertise: matcher }];
    }

    const tutors = await TutorProfile.find(query)
      .select('name photoUrl experienceYears expertise bio sessionFee isActive')
      .sort({ sessionFee: 1, name: 1 })
      .lean();
    const reviewStats = await getReviewStats(tutors.map((tutor) => tutor._id));

    return res.status(200).json({
      success: true,
      tutors: tutors.map((tutor) => ({
        ...tutor,
        ...(reviewStats.get(String(tutor._id)) || { averageRating: null, reviewCount: 0 }),
      })),
    });
  } catch (error) {
    return sendTutorError(res, error, 'load');
  }
};

export const getTutor = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid tutor ID.' });
  }

  try {
    const tutor = await TutorProfile.findOne({ _id: req.params.id, isActive: true }).lean();
    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor not found.' });
    }

    const [availableSlots, reviews, reviewStats] = await Promise.all([
      getOpenTutorSlots(tutor),
      Review.find({ tutor: tutor._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate('user', 'name')
        .lean(),
      getReviewStats([tutor._id]),
    ]);

    return res.status(200).json({
      success: true,
      tutor: {
        ...tutor,
        availabilitySlots: availableSlots,
        reviews: reviews.map((review) => ({
          rating: review.rating,
          comment: review.comment,
          createdAt: review.createdAt,
          studentName: review.user?.name || 'PipGuard learner',
        })),
        ...(reviewStats.get(String(tutor._id)) || { averageRating: null, reviewCount: 0 }),
      },
    });
  } catch (error) {
    return sendTutorError(res, error, 'load');
  }
};

export const listAdminTutors = async (req, res) => {
  try {
    const tutors = await TutorProfile.find({})
      .sort({ isActive: -1, createdAt: -1 })
      .lean();
    const reviewStats = await getReviewStats(tutors.map((tutor) => tutor._id));

    return res.status(200).json({
      success: true,
      tutors: tutors.map((tutor) => ({
        ...tutor,
        ...(reviewStats.get(String(tutor._id)) || { averageRating: null, reviewCount: 0 }),
      })),
    });
  } catch (error) {
    return sendTutorError(res, error, 'load');
  }
};

export const createTutor = async (req, res) => {
  try {
    const tutor = await TutorProfile.create({
      ...req.validatedBody,
      createdBy: req.user._id,
    });
    return res.status(201).json({ success: true, tutor });
  } catch (error) {
    return sendTutorError(res, error, 'create');
  }
};

export const updateTutor = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid tutor ID.' });
  }

  try {
    const tutor = await TutorProfile.findByIdAndUpdate(
      req.params.id,
      { ...req.validatedBody, isActive: true },
      { new: true, runValidators: true }
    );

    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor not found.' });
    }

    return res.status(200).json({ success: true, tutor });
  } catch (error) {
    return sendTutorError(res, error, 'update');
  }
};

export const removeTutor = async (req, res) => {
  if (!validId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid tutor ID.' });
  }

  try {
    const tutor = await TutorProfile.findByIdAndUpdate(
      req.params.id,
      { isActive: false, availabilitySlots: [] },
      { new: true, runValidators: true }
    );

    if (!tutor) {
      return res.status(404).json({ success: false, message: 'Tutor not found.' });
    }

    return res.status(200).json({ success: true, message: 'Tutor removed from discovery.' });
  } catch (error) {
    return sendTutorError(res, error, 'remove');
  }
};