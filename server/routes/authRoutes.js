
import express from 'express';

import {
  googleLogin,
  completeSetup,
  passwordLogin,
  logout,
  getMe,
} from '../controllers/authController.js';

import authMiddleware from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'PipGuard authentication API is available.',
  });
});

// Google verification for first-time users
router.post('/google', googleLogin);

// Create username and password
router.post('/complete-setup', completeSetup);

// Login for returning users
router.post('/login', passwordLogin);

// Logout
router.post('/logout', logout);

// Get logged-in user
router.get('/me', authMiddleware, getMe);

export default router;
