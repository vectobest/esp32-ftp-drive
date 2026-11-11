import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { signSession } from '../middleware/auth.js';
import { ApiError, badRequest } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 12;
const googleClient = env.googleClientId ? new OAuth2Client(env.googleClientId) : null;

function checkPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) throw badRequest('Password must be at least 8 characters');
  if (pw.length > 128) throw badRequest('Password is too long (max 128 characters)');
}

/**
 * Email sign-up rules. A typed email is NOT verified, so it gets fewer privileges than Google:
 * allowed for the very first account, otherwise only when ALLOW_REGISTRATION=true (and, if an
 * allowlist is set, the email must be on it). ADMIN_EMAILS is never applied to email sign-ups.
 */
async function emailSignupOpen(email) {
  const count = await User.countDocuments();
  if (count === 0) return { open: true, count };
  if (!env.allowRegistration) return { open: false, count };
  if (email && env.googleAllowedEmails.length && !env.googleAllowedEmails.includes(email)) return { open: false, count };
  return { open: true, count };
}

/** GET /api/auth/config: what the sign-in page needs. The client ID is public by design. */
export async function authConfig(_req, res) {
  const users = await User.estimatedDocumentCount();
  ok(res, {
    googleClientId: env.googleClientId || null,
    firstUser: users === 0,
    signupOpen: users === 0 || env.allowRegistration,
  });
}

/** POST /api/auth/register  { name, email, password } */
export async function register(req, res) {
  const { name, email, password } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) throw badRequest('Enter your name');
  if (!email || typeof email !== 'string' || !EMAIL.test(email.trim())) throw badRequest('Enter a valid email address');
  checkPassword(password);
  const cleanEmail = email.trim().toLowerCase();
  const { open, count } = await emailSignupOpen(cleanEmail);
  if (!open) throw new ApiError(403, 'Sign-up is closed on this drive. Ask the owner for access, or log in with Google.', 'REGISTRATION_CLOSED');
  if (await User.exists({ email: cleanEmail }))
    throw new ApiError(409, 'An account with this email already exists. Log in instead.', 'EMAIL_TAKEN');
  const user = await User.create({
    name: name.trim().slice(0, 80),
    email: cleanEmail,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    hasPassword: true,
    role: count === 0 ? 'admin' : 'user',
    lastLoginAt: new Date(),
  });
  ok(res, { token: signSession(user), user: user.toPublic() }, 'Account created', 201);
}

/** POST /api/auth/login  { email, password } */
export async function login(req, res) {
  const { email, password } = req.body || {};
  if (!email || !password || typeof email !== 'string' || typeof password !== 'string')
    throw badRequest('Enter your email and password');
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  if (user && !user.passwordHash)
    throw new ApiError(401, 'This account uses Google. Log in with Google, then add a password in Settings if you want one.', 'USE_GOOGLE');
  // Same message for unknown email and wrong password, so emails can't be probed.
  if (!user || !(await bcrypt.compare(password, user.passwordHash)))
    throw new ApiError(401, 'Incorrect email or password', 'BAD_CREDENTIALS');
  user.lastLoginAt = new Date();
  user.hasPassword = true;
  await user.save();
  ok(res, { token: signSession(user), user: user.toPublic() }, 'Logged in');
}

/** POST /api/auth/password  { currentPassword?, newPassword }. Google-only accounts may set a first password. */
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  checkPassword(newPassword);
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (user.passwordHash && !(await bcrypt.compare(String(currentPassword || ''), user.passwordHash)))
    throw new ApiError(401, 'Current password is incorrect', 'BAD_CREDENTIALS');
  const first = !user.passwordHash;
  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.hasPassword = true;
  user.tokenVersion += 1; // sign out other sessions
  await user.save();
  ok(res, { token: signSession(user), user: user.toPublic() }, first ? 'Password set' : 'Password changed; other sessions were signed out');
}

/**
 * POST /api/auth/google  { credential }
 * credential is the ID token (JWT) Google Identity Services gives the browser. google-auth-library
 * checks its signature against Google's keys, the audience (our client ID), issuer and expiry.
 * We then sign the user in with our own session token.
 */
export async function googleLogin(req, res) {
  if (!googleClient) throw new ApiError(503, 'Google sign-in is not configured on this server (GOOGLE_CLIENT_ID)', 'GOOGLE_DISABLED');
  const { credential } = req.body || {};
  if (!credential || typeof credential !== 'string' || credential.length > 4096) throw badRequest('Missing Google credential');

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: env.googleClientId });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Google sign-in could not be verified. Please try again.', 'GOOGLE_INVALID');
  }
  if (!payload?.sub || !payload.email || payload.email_verified !== true)
    throw new ApiError(401, 'Your Google account email is not verified', 'GOOGLE_UNVERIFIED');

  const email = payload.email.toLowerCase();
  const allow = env.googleAllowedEmails;
  const isAdminEmail = env.adminEmails.includes(email);
  if (allow.length && !allow.includes(email) && !isAdminEmail)
    throw new ApiError(403, `${email} is not allowed to use this drive`, 'GOOGLE_NOT_ALLOWED');

  // Match by Google ID first, then by email (links accounts created before the Google ID was stored).
  let user = await User.findOne({ googleId: payload.sub });
  if (!user) user = await User.findOne({ email });

  if (!user) {
    const count = await User.countDocuments();
    const invited = allow.includes(email) || isAdminEmail;
    if (count > 0 && !env.allowRegistration && !invited)
      throw new ApiError(403, 'Registration is closed on this drive', 'REGISTRATION_CLOSED');
    user = new User({
      name: (payload.name || email.split('@')[0]).slice(0, 80),
      email,
      googleId: payload.sub,
      role: count === 0 ? 'admin' : 'user',
    });
  } else if (user.googleId && user.googleId !== payload.sub) {
    throw new ApiError(409, 'This email is linked to a different Google account', 'GOOGLE_MISMATCH');
  }

  user.googleId = payload.sub;
  if (payload.picture) user.avatarUrl = payload.picture;
  if (isAdminEmail) user.role = 'admin';
  user.lastLoginAt = new Date();
  await user.save();
  ok(res, { token: signSession(user), user: user.toPublic() }, 'Signed in with Google');
}

export const me = (req, res) => ok(res, { user: req.user.toPublic() });

export async function logout(req, res) {
  // Invalidate every token this user holds (all devices).
  req.user.tokenVersion += 1;
  await req.user.save();
  ok(res, null, 'Signed out');
}

export async function updateProfile(req, res) {
  const { name } = req.body || {};
  if (!name || typeof name !== 'string' || !name.trim()) throw badRequest('Name is required');
  req.user.name = name.trim().slice(0, 80);
  await req.user.save();
  ok(res, { user: req.user.toPublic() }, 'Profile updated');
}
