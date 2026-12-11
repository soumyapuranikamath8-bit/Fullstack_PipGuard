import express from 'express';

import authMiddleware from '../middleware/authMiddleware.js';
import validate from '../middleware/validate.js';
import {
  createJournalEntry,
  deleteJournalEntry,
  journalEntrySchema,
  listJournalEntries,
  forexPracticeSyncSchema,
  syncForexPracticeTrades,
  updateJournalEntry,
} from '../controllers/journal.controller.js';

const router = express.Router();

router.use(authMiddleware);
router.get('/', listJournalEntries);
router.post('/', validate(journalEntrySchema), createJournalEntry);
router.post('/forex-practice/sync', validate(forexPracticeSyncSchema), syncForexPracticeTrades);
router.put('/:id', validate(journalEntrySchema), updateJournalEntry);
router.delete('/:id', deleteJournalEntry);

export default router;
