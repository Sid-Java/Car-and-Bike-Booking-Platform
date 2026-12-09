// Email address validation shared by the routes and the User model.
//
// The old pattern /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/ backtracks quadratically on a
// long run of dots: 90,000 of them kept the server busy for about 4 seconds.
// Here the length is capped first (254 is the longest valid address), and the
// domain is matched label by label. A label can't contain a dot, so every dot
// ends exactly one label and the regex runs in linear time.
const MAX_EMAIL_LENGTH = 254;
const EMAIL_RE = /^[^\s@]{1,64}@(?:[^\s@.]+\.)+[^\s@.]{2,}$/;

function isValidEmail(email) {
  return typeof email === 'string' && email.length <= MAX_EMAIL_LENGTH && EMAIL_RE.test(email);
}

// The one place emails are canonicalised, so lookups, limits and storage agree.
const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

module.exports = { isValidEmail, normalizeEmail, MAX_EMAIL_LENGTH };
