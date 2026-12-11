import test from 'node:test';
import assert from 'node:assert/strict';

import { tutorProfileSchema } from './controllers/tutor.controller.js';

const profile = (availabilitySlots) => ({
  name: 'Trading Tutor',
  photoUrl: '',
  experienceYears: 5,
  expertise: ['Risk management'],
  bio: 'A trading tutor profile with enough detail for a useful introduction.',
  sessionFee: 2500,
  availabilitySlots,
});

test('accepts distinct non-overlapping tutor availability slots', () => {
  const result = tutorProfileSchema.safeParse(profile([
    { startsAt: '2030-01-01T10:00:00.000Z', durationMinutes: 60 },
    { startsAt: '2030-01-01T11:00:00.000Z', durationMinutes: 45 },
  ]));

  assert.equal(result.success, true);
});

test('rejects overlapping tutor availability slots', () => {
  const result = tutorProfileSchema.safeParse(profile([
    { startsAt: '2030-01-01T10:00:00.000Z', durationMinutes: 60 },
    { startsAt: '2030-01-01T10:30:00.000Z', durationMinutes: 45 },
  ]));

  assert.equal(result.success, false);
  assert.ok(result.error.issues.some((issue) => issue.message.includes('overlapping')));
});
