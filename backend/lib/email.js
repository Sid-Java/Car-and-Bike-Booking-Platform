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

// The one place emails are canonicalised, so lookups, limits and storage agree (#20).
// NFKC folds look-alike forms (full-width "ａ", ligatures, composed vs decomposed
// accents) into one spelling, so "ａsha@x.com" and "asha@x.com" are the same
// account rather than two that look identical.
const normalizeEmail = (email) => String(email || '').trim().normalize('NFKC').toLowerCase().normalize('NFKC');

// A few characters change again when the result is normalised a second time
// (case mapping and compatibility folding interact). Sign-up refuses those.
const isStableEmail = (email) => normalizeEmail(email) === normalizeEmail(normalizeEmail(email));

// Spellings an account created before #20 could be stored under (trim +
// lower-case only): as typed, and its composed/decomposed variants.
const legacyEmails = (email) => {
  const raw = String(email || '').trim();
  const out = new Set([raw, raw.normalize('NFC'), raw.normalize('NFD')].map((v) => v.toLowerCase()));
  out.delete(normalizeEmail(raw));
  return [...out];
};

module.exports = { isValidEmail, normalizeEmail, isStableEmail, legacyEmails, MAX_EMAIL_LENGTH };
