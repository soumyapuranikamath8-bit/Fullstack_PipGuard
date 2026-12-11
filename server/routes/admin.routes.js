import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import authorize from '../middleware/authorize.js';
import validate from '../middleware/validate.js';
import {
  createTutor,
  listAdminTutors,
  removeTutor,
  tutorProfileSchema,
  updateTutor,
} from '../controllers/tutor.controller.js';

const router = express.Router();

router.use(authMiddleware, authorize('admin'));
router.get('/tutors', listAdminTutors);
router.post('/tutors', validate(tutorProfileSchema), createTutor);
router.put('/tutors/:id', validate(tutorProfileSchema), updateTutor);
router.delete('/tutors/:id', removeTutor);

export default router;