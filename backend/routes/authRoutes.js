const router = require('express').Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const config = require('../config');
const { requireAuth } = require('../middleware/auth');
const sendEmail = require('../utils/sendEmail');
const { registrationEmail, passwordResetEmail, passwordChangedEmail } = require('../utils/emailTemplates');

const { isValidEmail, normalizeEmail, isStableEmail, legacyEmails } = require('../lib/email');
const { passwordTooLong, TOO_LONG_MESSAGE } = require('../lib/password');
// 10 failed sign-ins per 15 minutes per IP; registrations are capped separately.
const limiterBase = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in a few minutes.' },
};
const loginLimiter = rateLimit({ ...limiterBase, limit: config.env === 'test' ? 1000 : 10, skipSuccessfulRequests: true });
const registerLimiter = rateLimit({ ...limiterBase, windowMs: 60 * 60 * 1000, limit: config.env === 'test' ? 1000 : 10 });
const refreshLimiter = rateLimit({ ...limiterBase, limit: config.env === 'test' ? 1000 : 60 });
// Reset emails: 5 per hour per IP, and 3 per hour per address so nobody can flood someone's inbox.
const forgotLimiter = rateLimit({ ...limiterBase, windowMs: 60 * 60 * 1000, limit: config.env === 'test' ? 1000 : 5 });
const forgotPerEmail = rateLimit({
  ...limiterBase,
  windowMs: 60 * 60 * 1000,
  limit: config.env === 'test' ? 1000 : 3,
  keyGenerator: (req) => `email:${normalizeEmail(req.body?.email)}`,
  // Pretend success so the limiter can't be used to learn which emails have accounts.
  handler: (_req, res) => res.json({ message: FORGOT_MESSAGE }),
});
const resetLimiter = rateLimit({ ...limiterBase, limit: config.env === 'test' ? 1000 : 10 });
// Failed sign-ins are also counted per account, so an attacker rotating IP addresses
// still gets only 10 guesses at one password per 15 minutes. Only failures count,
// and the window is short, so the owner is never locked out for long.
const loginPerAccount = rateLimit({
  ...limiterBase,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${normalizeEmail(req.body?.email)}`,
  message: { error: 'Too many failed attempts for this account. Try again in 15 minutes, or reset your password.' },
});

const RESET_TTL_MINUTES = 30;
const FORGOT_MESSAGE = 'If an account exists for that email, we’ve sent a link to reset the password.';
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
// Constant-time comparison for secrets (#14). Hashing both sides first gives
// equal-length inputs, as timingSafeEqual requires, without leaking the length.
const safeEqual = (a, b) =>
  typeof a === 'string' && typeof b === 'string' &&
  crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
const appOrigin = () => config.corsOrigins[0];

const cookieOptions = {
  httpOnly: true,
  secure: config.env === 'production',
  sameSite: 'strict', // same-origin app: the refresh cookie is never needed cross-site
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/api/auth',
};

// Accounts created before #20 were stored as trim().toLowerCase(); fall back to
// that spelling so nobody is locked out by the new canonical form.
async function findUserByEmail(rawEmail) {
  const user = await User.findOne({ email: normalizeEmail(rawEmail) });
  if (user) return user;
  const legacy = legacyEmails(rawEmail);
  return legacy.length ? User.findOne({ email: { $in: legacy } }) : null;
}

function issueTokens(user) {
  if (!config.jwtSecret) throw new Error('JWT_SECRET is not configured');
  const accessToken = jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, { expiresIn: '15m', algorithm: 'HS256' });
  const refreshToken = jwt.sign({ id: user._id }, config.jwtRefreshSecret, { expiresIn: '7d', algorithm: 'HS256' });
  return { accessToken, refreshToken };
}

async function startSession(res, user) {
  const { accessToken, refreshToken } = issueTokens(user);
  user.refreshToken = refreshToken;
  user.lastLogin = new Date();
  await user.save();
  res.cookie('refreshToken', refreshToken, cookieOptions);
  return { user: user.toJSON(), token: accessToken };
}

router.post('/register', registerLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    const fields = {};
    if (name.length < 2) fields.name = 'Enter your full name';
    if (!isValidEmail(email) || !isStableEmail(req.body.email)) fields.email = 'Enter a valid email address';
    if (password.length < 8) fields.password = 'Use at least 8 characters';
    else if (passwordTooLong(password)) fields.password = TOO_LONG_MESSAGE;
    if (Object.keys(fields).length) return res.status(400).json({ error: 'Check the highlighted fields', fields });

    if (await findUserByEmail(req.body.email)) {
      return res.status(409).json({ error: 'An account with this email already exists', fields: { email: 'Already registered — sign in instead' } });
    }
    const user = new User({ name, email, password });
    const session = await startSession(res, user);

    sendEmail(email, ...Object.values(registrationEmail(name))).catch((e) =>
      console.error('Welcome email failed:', e.message)
    );
    return res.status(201).json(session);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', loginLimiter, loginPerAccount, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    // Sign-in still accepts up to 128 characters so accounts created before the 72-byte rule keep working.
    if (!email || !password || password.length > 128) return res.status(400).json({ error: 'Enter your email and password' });
    const user = await findUserByEmail(req.body.email);
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'That email and password don’t match' });
    }
    return res.json(await startSession(res, user));
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', forgotLimiter, forgotPerEmail, async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address', fields: { email: 'Enter a valid email address' } });
    }
    const user = await findUserByEmail(req.body.email);
    if (user) {
      const token = crypto.randomBytes(32).toString('base64url');
      user.resetTokenHash = hashToken(token);
      user.resetTokenExpires = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);
      await user.save();
      // The token travels in the URL fragment, which browsers never send to servers or in Referer headers.
      const link = `${appOrigin()}/reset-password#token=${token}`;
      const { subject, html } = passwordResetEmail(user.name, link, RESET_TTL_MINUTES);
      try {
        // The address on file, not the typed spelling.
        await sendEmail(user.email, subject, html);
      } catch (e) {
        console.error('Reset email failed:', e.message);
      }
    }
    // Same answer either way, so this endpoint can't be used to find out who has an account.
    return res.json({ message: FORGOT_MESSAGE });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', resetLimiter, async (req, res, next) => {
  try {
    const token = String(req.body.token || '');
    const password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ error: 'Check the highlighted fields', fields: { password: 'Use at least 8 characters' } });
    if (passwordTooLong(password)) return res.status(400).json({ error: 'Check the highlighted fields', fields: { password: TOO_LONG_MESSAGE } });
    const invalid = { error: 'This reset link is invalid or has expired. Request a new one.', code: 'RESET_INVALID' };
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return res.status(400).json(invalid);

    // Find and burn the token in one step so a link can only ever be used once.
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } },
      { $unset: { resetTokenHash: 1, resetTokenExpires: 1 } },
      { returnDocument: 'after' }
    );
    if (!user) return res.status(400).json(invalid);

    user.password = password;
    user.passwordChangedAt = new Date();
    user.refreshToken = undefined; // signs out every other device
    await user.save();
    res.clearCookie('refreshToken', { ...cookieOptions, maxAge: undefined });

    const { subject, html } = passwordChangedEmail(user.name);
    sendEmail(user.email, subject, html).catch((e) => console.error('Password-changed email failed:', e.message));
    return res.json({ message: 'Password updated. Sign in with your new password.', email: user.email });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh-token', refreshLimiter, async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (!refreshToken) return res.status(401).json({ error: 'Session expired' });
  try {
    const decoded = jwt.verify(refreshToken, config.jwtRefreshSecret, { algorithms: ['HS256'] });
    const user = await User.findById(decoded.id);
    if (!user || !safeEqual(user.refreshToken, refreshToken)) return res.status(401).json({ error: 'Session expired' });
    const session = await startSession(res, user);
    return res.json(session);
  } catch {
    return res.status(401).json({ error: 'Session expired' });
  }
});

router.post('/logout', async (req, res) => {
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken) {
    await User.updateOne({ refreshToken }, { $unset: { refreshToken: 1 } }).catch(() => {});
  }
  res.clearCookie('refreshToken', { ...cookieOptions, maxAge: undefined });
  res.json({ message: 'Signed out' });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'Account not found' });
    return res.json(user);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
