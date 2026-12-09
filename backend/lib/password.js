// bcrypt only uses the first 72 bytes of its input and silently ignores the rest,
// so "<72 bytes>A" and "<72 bytes>B" would hash the same. New passwords are
// refused past 72 UTF-8 bytes instead (about 72 English letters, fewer for
// emoji or non-Latin scripts, which take 2-4 bytes per character).
const MAX_PASSWORD_BYTES = 72;
const TOO_LONG_MESSAGE = 'Use at most 72 characters (fewer if it has emoji or non-English letters)';

const passwordTooLong = (password) => Buffer.byteLength(String(password), 'utf8') > MAX_PASSWORD_BYTES;

module.exports = { MAX_PASSWORD_BYTES, TOO_LONG_MESSAGE, passwordTooLong };
