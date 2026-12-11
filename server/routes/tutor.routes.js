import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import { getTutor, listTutors } from '../controllers/tutor.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/', listTutors);
router.get('/:id', getTutor);

export default router;