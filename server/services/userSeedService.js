const { User } = require('../models/User');
const { hashPassword } = require('../utils/authUtils');

async function ensureDefaultUsers() {
  const existingCount = await User.countDocuments();
  if (existingCount > 0) {
    return;
  }

  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';
  const glPassword = process.env.DEFAULT_GL_PASSWORD || 'gl123';

  await User.create([
    {
      username: 'admin',
      name: 'Kaizen Admin',
      role: 'admin',
      passwordHash: hashPassword(adminPassword),
      isActive: true,
    },
    {
      username: 'gl',
      name: 'Group Leader',
      role: 'gl',
      passwordHash: hashPassword(glPassword),
      isActive: true,
    },
  ]);

  console.log('[Auth] Seeded default users: "admin" (Admin) and "gl" (GL). Change default passwords after first login.');
}

module.exports = {
  ensureDefaultUsers,
};
