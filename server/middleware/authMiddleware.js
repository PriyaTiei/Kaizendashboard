const { User } = require('../models/User');
const {
  COOKIE_NAME,
  parseCookies,
  verifySessionToken,
} = require('../utils/authUtils');

async function requireAuth(req, res, next) {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_NAME];
    const decoded = verifySessionToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }

    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Session is invalid or account is disabled.' });
    }

    req.user = {
      id: String(user._id),
      username: user.username,
      name: user.name,
      role: user.role,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Access denied. Only Admin can perform this action.',
      });
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
