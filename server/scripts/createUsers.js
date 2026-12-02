const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const { connectDB } = require('../config/db');
const { User, USER_ROLES } = require('../models/User');
const { hashPassword } = require('../utils/authUtils');

/**
 * Default / batch users created when running:
 *   npm run create-users
 *   (or: node server/scripts/createUsers.js)
 *
 * You can edit or add your office team accounts below before running on the office server,
 * OR pass CLI flags for a single user:
 *   node server/scripts/createUsers.js --username gl_yellow --name "Yellow Shift GL" --role gl --password "YourPassword"
 */
const DEFAULT_USERS = [
  {
    username: 'admin',
    name: 'Kaizen Admin',
    role: 'admin',
    password: process.env.DEFAULT_ADMIN_PASSWORD || 'admin123',
  },
  {
    username: 'gl',
    name: 'Group Leader',
    role: 'gl',
    password: process.env.DEFAULT_GL_PASSWORD || 'gl123',
  },
];

function getArgValue(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return null;
  return process.argv[idx + 1];
}

function hasFlag(flag) {
  return process.argv.includes(flag);
}

async function upsertUser({ username, name, role, password }, updateExisting) {
  const normalizedUsername = String(username || '').trim().toLowerCase();
  const normalizedRole = String(role || 'gl').trim().toLowerCase();
  const displayName = String(name || normalizedUsername).trim();

  if (!normalizedUsername || !password) {
    throw new Error('Username and password are required.');
  }
  if (!USER_ROLES.includes(normalizedRole)) {
    throw new Error(`Invalid role "${normalizedRole}". Allowed roles: ${USER_ROLES.join(', ')}`);
  }

  const existing = await User.findOne({ username: normalizedUsername });
  if (existing) {
    if (!updateExisting) {
      console.log(`[Users] Skipped "${normalizedUsername}" (already exists; pass --update to overwrite password/role).`);
      return 'skipped';
    }
    existing.name = displayName;
    existing.role = normalizedRole;
    existing.passwordHash = hashPassword(password);
    existing.isActive = true;
    await existing.save();
    console.log(`[Users] Updated "${normalizedUsername}" (role: ${normalizedRole}).`);
    return 'updated';
  }

  await User.create({
    username: normalizedUsername,
    name: displayName,
    role: normalizedRole,
    passwordHash: hashPassword(password),
    isActive: true,
  });
  console.log(`[Users] Created "${normalizedUsername}" (role: ${normalizedRole}).`);
  return 'created';
}

async function main() {
  if (hasFlag('--help') || hasFlag('-h')) {
    console.log(`
Usage:
  npm run create-users
      Creates default users from DEFAULT_USERS in server/scripts/createUsers.js (skips existing).

  node server/scripts/createUsers.js --username <id> --name "<Display Name>" --role <admin|gl> --password "<pass>" [--update]
      Creates (or updates with --update) a specific user in MongoDB.

  node server/scripts/createUsers.js --list
      Lists all users currently stored in MongoDB.

  node server/scripts/createUsers.js --disable <username>
  node server/scripts/createUsers.js --enable <username>
  node server/scripts/createUsers.js --delete <username>
      Disables, enables, or deletes a user account.
`);
    process.exit(0);
  }

  await connectDB();

  if (hasFlag('--list')) {
    const users = await User.find().sort({ role: 1, username: 1 }).lean();
    if (users.length === 0) {
      console.log('[Users] No users found in MongoDB.');
    } else {
      console.table(
        users.map((u) => ({
          username: u.username,
          name: u.name,
          role: u.role,
          active: u.isActive,
        }))
      );
    }
    process.exit(0);
  }

  const disableTarget = getArgValue('--disable');
  if (disableTarget) {
    const res = await User.updateOne(
      { username: disableTarget.trim().toLowerCase() },
      { $set: { isActive: false } }
    );
    console.log(res.matchedCount ? `[Users] Disabled "${disableTarget}".` : `[Users] User "${disableTarget}" not found.`);
    process.exit(0);
  }

  const enableTarget = getArgValue('--enable');
  if (enableTarget) {
    const res = await User.updateOne(
      { username: enableTarget.trim().toLowerCase() },
      { $set: { isActive: true } }
    );
    console.log(res.matchedCount ? `[Users] Enabled "${enableTarget}".` : `[Users] User "${enableTarget}" not found.`);
    process.exit(0);
  }

  const deleteTarget = getArgValue('--delete');
  if (deleteTarget) {
    const res = await User.deleteOne({ username: deleteTarget.trim().toLowerCase() });
    console.log(res.deletedCount ? `[Users] Deleted "${deleteTarget}".` : `[Users] User "${deleteTarget}" not found.`);
    process.exit(0);
  }

  const updateExisting = hasFlag('--update');
  const cliUsername = getArgValue('--username');

  if (cliUsername) {
    const cliName = getArgValue('--name') || cliUsername;
    const cliRole = getArgValue('--role') || 'gl';
    const cliPassword = getArgValue('--password');
    if (!cliPassword) {
      throw new Error('Missing --password for --username.');
    }
    await upsertUser(
      { username: cliUsername, name: cliName, role: cliRole, password: cliPassword },
      updateExisting
    );
    process.exit(0);
  }

  for (const userSpec of DEFAULT_USERS) {
    await upsertUser(userSpec, updateExisting);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[Users Error]', err.message || err);
  process.exit(1);
});
