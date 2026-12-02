const express = require('express');
const { User } = require('../models/User');
const {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  signSessionToken,
  getCookieOptions,
} = require('../utils/authUtils');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

function sanitizeUser(userDoc) {
  return {
    id: String(userDoc._id),
    username: userDoc.username,
    name: userDoc.name,
    role: userDoc.role,
    isActive: userDoc.isActive,
  };
}

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await User.findOne({ username }).select('+passwordHash').lean();
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account is disabled. Contact Admin.' });
    }

    const cleanUser = sanitizeUser(user);
    const token = signSessionToken(cleanUser);
    res.cookie(COOKIE_NAME, token, getCookieOptions());

    return res.json({ user: cleanUser });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  const opts = getCookieOptions();
  res.clearCookie(COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    sameSite: opts.sameSite,
    path: opts.path,
    secure: opts.secure,
  });
  return res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required.' });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }

    const user = await User.findById(req.user.id).select('+passwordHash');
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = hashPassword(newPassword);
    await user.save();
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
