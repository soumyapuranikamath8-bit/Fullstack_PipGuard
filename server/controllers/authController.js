
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const SESSION_DURATION = '30d';
const SESSION_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

const createToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: SESSION_DURATION }
  );
};

const authCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
};

const setAuthCookie = (res, token) => {
  res.cookie('pipguard_token', token, {
    ...authCookieOptions(),
    maxAge: SESSION_MAX_AGE,
  });
};

const sendUserResponse = (res, user, token) => {
  setAuthCookie(res, token);

  return res.status(200).json({
    success: true,
    message: 'Login successful',
    user: {
      id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      picture: user.picture,
      role: user.role,
    },
  });
};

// FIRST STEP: GOOGLE EMAIL VERIFICATION
export const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({
        success: false,
        message: 'Google credential is required',
      });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.sub || !payload.email_verified) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or unverified Google account',
      });
    }

    const email = payload.email.toLowerCase();

    let user = await User.findOne({
      googleId: payload.sub,
    });

    if (!user) {
      const existingUser = await User.findOne({ email });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'This email already belongs to another account.',
        });
      }

      user = await User.create({
        googleId: payload.sub,
        name: payload.name || email.split('@')[0],
        email,
        picture: payload.picture || '',
        role: 'learner',
        isVerified: true,
      });
    }

    // Existing account with credentials can log in normally.
    if (user.username) {
      const token = createToken(user);
      return sendUserResponse(res, user, token);
    }

    // New users must create their username and password.
    const setupToken = jwt.sign(
      {
        userId: user._id,
        purpose: 'account_setup',
      },
      process.env.JWT_SECRET,
      { expiresIn: '10m' }
    );

    return res.status(200).json({
      success: true,
      setupRequired: true,
      setupToken,
      message: 'Create your username and password',
      user: {
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Google login error:', error.message);

    return res.status(401).json({
      success: false,
      message: 'Google authentication failed',
    });
  }
};

// SECOND STEP: CREATE USERNAME AND PASSWORD
export const completeSetup = async (req, res) => {
  try {
    const { setupToken, username, password } = req.body;

    if (!setupToken || !username || !password) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required',
      });
    }

    const decoded = jwt.verify(
      setupToken,
      process.env.JWT_SECRET
    );

    if (decoded.purpose !== 'account_setup') {
      return res.status(401).json({
        success: false,
        message: 'Invalid setup token',
      });
    }

    const cleanUsername = username.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3-20 characters and contain only letters, numbers, or underscores.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters.',
      });
    }

    const existingUsername = await User.findOne({
      username: cleanUsername,
    });

    if (existingUsername) {
      return res.status(409).json({
        success: false,
        message: 'Username is already taken. Choose another.',
      });
    }

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found',
      });
    }

    if (user.username) {
      return res.status(409).json({
        success: false,
        message: 'Account setup is already completed.',
      });
    }

    user.username = cleanUsername;
    user.passwordHash = await bcrypt.hash(password, 12);

    await user.save();

    const token = createToken(user);

    return sendUserResponse(res, user, token);
  } catch (error) {
    console.error('Account setup error:', error.message);

    return res.status(401).json({
      success: false,
      message: 'Account setup failed. Please verify your Google email again.',
    });
  }
};

// RETURNING USERS: USERNAME AND PASSWORD LOGIN
export const passwordLogin = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your username and password.',
      });
    }

    const user = await User.findOne({
      username: username.trim().toLowerCase(),
    }).select('+passwordHash');

    if (!user || !user.passwordHash) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect username or password.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect username or password.',
      });
    }

    const token = createToken(user);

    return sendUserResponse(res, user, token);
  } catch (error) {
    console.error('Password login error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.',
    });
  }
};

// LOGOUT
export const logout = (req, res) => {
  res.clearCookie('pipguard_token', authCookieOptions());

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

// GET CURRENT USER
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      username: req.user.username,
      email: req.user.email,
      picture: req.user.picture,
      role: req.user.role,
    },
  });
};
