// Security regression tests for the pen-test checklist fixes.
// Runs the real Express app against an in-memory MongoDB: `npm test`.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-access-secret-0123456789abcdefghij';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789abcdefghij';
process.env.MAIL_MODE = 'log';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../app');

let mongo;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const register = (body) => request(app).post('/api/auth/register').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);

test('baseline: register, sign in, refresh and sign out work', async () => {
  const agent = request.agent(app);
  const reg = await agent.post('/api/auth/register').send({ name: 'Asha', email: 'asha@example.com', password: 'correct-horse-1' });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  const bad = await login({ email: 'asha@example.com', password: 'wrong-password-1' });
  assert.equal(bad.status, 401);
  const ok = await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'correct-horse-1' });
  assert.equal(ok.status, 200);
  const refreshed = await agent.post('/api/auth/refresh-token');
  assert.equal(refreshed.status, 200);
  assert.ok(refreshed.body.token);
  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${refreshed.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.email, 'asha@example.com');
});

test('#7 ReDoS: hostile email input is rejected fast', async () => {
  const { isValidEmail } = require('../lib/email');
  for (const ok of ['a@b.co', 'first.last@mail.example.com', 'x+tag@sub.domain.in']) assert.equal(isValidEmail(ok), true, ok);
  for (const bad of ['a@b', 'a@b.c', 'a@b..com', '@b.com', 'a b@c.com', 'a@b@c.com', `${'a'.repeat(65)}@b.com`, `a@${'b'.repeat(250)}.com`]) {
    assert.equal(isValidEmail(bad), false, bad);
  }
  // 90,000 dots took ~4 s per request with the old pattern.
  for (const evil of [`a@${'.'.repeat(90000)}@`, `a@${'a.'.repeat(45000)}`, `${'a'.repeat(90000)}@x.com`]) {
    const t = process.hrtime.bigint();
    assert.equal(isValidEmail(evil), false);
    assert.ok(Number(process.hrtime.bigint() - t) / 1e6 < 50, 'regex took too long');
  }
  const t = Date.now();
  const res = await register({ name: 'Evil', email: `a@${'.'.repeat(90000)}@`, password: 'whatever-pass-1' });
  assert.equal(res.status, 400);
  assert.ok(Date.now() - t < 1000, `register took ${Date.now() - t} ms`);
  const forgot = await request(app).post('/api/auth/forgot-password').send({ email: `a@${'.'.repeat(90000)}@` });
  assert.equal(forgot.status, 400);
});

test('#2 bcrypt: passwords over 72 bytes are refused, not silently cut', async () => {
  const at72 = 'p'.repeat(71) + '1';
  const ok = await register({ name: 'Max', email: 'max72@example.com', password: at72 });
  assert.equal(ok.status, 201);
  // Before: 128 characters allowed, so anything after byte 72 was ignored by bcrypt.
  const tooLong = await register({ name: 'Long', email: 'long@example.com', password: 'p'.repeat(72) + 'tail' });
  assert.equal(tooLong.status, 400);
  assert.match(tooLong.body.fields.password, /72/);
  // 25 Devanagari letters = 75 bytes: short in characters, too long for bcrypt.
  const hindi = await register({ name: 'Hindi', email: 'hindi@example.com', password: 'क'.repeat(25) });
  assert.equal(hindi.status, 400);
  const emoji = await register({ name: 'Emoji', email: 'emoji@example.com', password: '🔑'.repeat(19) });
  assert.equal(emoji.status, 400);
  // The model refuses too, whatever code path sets the password.
  const User = require('../models/User');
  await assert.rejects(new User({ name: 'Direct', email: 'direct@example.com', password: 'x'.repeat(73) }).save(), /72 bytes/);
  // Sign-in itself still works for the 72-byte account.
  assert.equal((await login({ email: 'max72@example.com', password: at72 })).status, 200);
});

test('#11 rate limits: failed sign-ins are capped per account, not just per IP', async () => {
  await register({ name: 'Target', email: 'target@example.com', password: 'real-password-1' });
  await register({ name: 'Bystander', email: 'bystander@example.com', password: 'real-password-2' });
  // Correct sign-ins don't use up the allowance.
  for (let i = 0; i < 3; i++) assert.equal((await login({ email: 'target@example.com', password: 'real-password-1' })).status, 200);
  // 10 wrong guesses, each from a different client IP (trust proxy = 1 hop).
  for (let i = 0; i < 10; i++) {
    const r = await request(app).post('/api/auth/login').set('X-Forwarded-For', `203.0.113.${i + 1}`)
      .send({ email: ' TARGET@example.com ', password: `guess-${i}` });
    assert.equal(r.status, 401, `guess ${i}`);
  }
  // The 11th attempt is blocked whatever the IP, spelling or password.
  const blocked = await request(app).post('/api/auth/login').set('X-Forwarded-For', '198.51.100.7')
    .send({ email: 'target@example.com', password: 'real-password-1' });
  assert.equal(blocked.status, 429);
  // Other accounts are unaffected.
  assert.equal((await login({ email: 'bystander@example.com', password: 'real-password-2' })).status, 200);
});

test('#20 Unicode: look-alike emails resolve to one account', async () => {
  const { normalizeEmail, isStableEmail } = require('../lib/email');
  // Decomposed "é" (e + U+0301) vs composed "é"; full-width letters; ligature.
  assert.equal(normalizeEmail('José@Example.com'), normalizeEmail('josé@example.com'));
  assert.equal(normalizeEmail('ａsha@example.com'), 'asha@example.com');
  assert.equal(normalizeEmail('ﬁona@example.com'), 'fiona@example.com');
  assert.equal(isStableEmail('asha@example.com'), true);

  const first = await register({ name: 'Jose', email: 'josé@example.com', password: 'unicode-pass-1' });
  assert.equal(first.status, 201);
  assert.equal(first.body.user.email, 'josé@example.com'.normalize('NFKC'));
  // Same address typed with a decomposed accent: refused as a duplicate, not a second account.
  const dupe = await register({ name: 'Jose 2', email: 'JOSÉ@example.com', password: 'unicode-pass-2' });
  assert.equal(dupe.status, 409);
  // And it signs in to the same account.
  const signin = await login({ email: 'josé@EXAMPLE.com', password: 'unicode-pass-1' });
  assert.equal(signin.status, 200);
  assert.equal(signin.body.user.id ?? signin.body.user._id, first.body.user.id ?? first.body.user._id);
  // Full-width look-alike of an existing account is the same account.
  await register({ name: 'Asha W', email: 'asha.w@example.com', password: 'unicode-pass-3' });
  assert.equal((await register({ name: 'Fake', email: 'ａsha.w@example.com', password: 'unicode-pass-4' })).status, 409);
});

test('#20 Unicode: accounts stored before canonical emails still sign in', async () => {
  const User = require('../models/User');
  // Simulate a pre-#20 account stored with a decomposed accent (trim + lower-case only).
  await new User({ name: 'Legacy', email: 'rené@example.com', password: 'legacy-pass-1' }).save();
  const r = await login({ email: 'RENÉ@example.com', password: 'legacy-pass-1' });
  assert.equal(r.status, 200);
  // Typed with a composed accent (how most phones send it): same old account, no duplicate.
  assert.equal((await login({ email: 'ren\u00e9@example.com', password: 'legacy-pass-1' })).status, 200);
  assert.equal((await register({ name: 'Dupe', email: 'ren\u00e9@example.com', password: 'other-pass-1' })).status, 409);
});

test('#14 timing: refresh tokens are compared in constant time and still validated', async () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../routes/authRoutes.js'), 'utf8');
  assert.doesNotMatch(src, /refreshToken\s*!==\s*refreshToken/);
  assert.match(src, /timingSafeEqual/);
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({ name: 'Ravi', email: 'ravi@example.com', password: 'refresh-pass-1' });
  assert.equal((await agent.post('/api/auth/refresh-token')).status, 200);
  // A validly signed token that is no longer the stored one (rotated) is refused.
  const jwt = require('jsonwebtoken');
  const User = require('../models/User');
  const u = await User.findOne({ email: 'ravi@example.com' });
  // Backdated so it differs from the stored token (same data in the same second signs identically).
  const stale = jwt.sign({ id: u._id, iat: Math.floor(Date.now() / 1000) - 3600 }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d', algorithm: 'HS256' });
  const r = await request(app).post('/api/auth/refresh-token').set('Cookie', `refreshToken=${stale}`);
  assert.equal(r.status, 401);
});

test('mongoose 9: fleet sync, browse, quote, book, list, cancel and admin edits all work', async () => {
  const { syncFleet, ensureAdmin } = require('../lib/fleetSync');
  await syncFleet({ log: () => {} });
  await syncFleet({ log: () => {} }); // second run: upserts and settings updates, no duplicates
  assert.equal(await ensureAdmin({ email: 'admin@example.com', password: 'admin-password-123' }), true);

  const list = await request(app).get('/api/vehicles?type=car');
  assert.equal(list.status, 200);
  assert.ok(list.body.results.length > 10, 'fleet seeded');
  const car = list.body.results.find((v) => v.available !== false);
  const one = await request(app).get(`/api/vehicles/${car.id}`);
  assert.equal(one.status, 200);
  assert.equal((await request(app).get('/api/vehicles/not-an-id')).status, 404);

  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const quote = await request(app).post('/api/bookings/quote').send({ vehicleId: car.id, start: day(10), end: day(12) });
  assert.equal(quote.status, 200);

  const reg = await register({ name: 'Booker', email: 'booker@example.com', password: 'booking-pass-1' });
  const auth = { Authorization: `Bearer ${reg.body.token}` };
  const booking = await request(app).post('/api/bookings').set(auth)
    .send({ vehicleId: car.id, start: day(10), end: day(12), name: 'Booker Test', phone: '9876543210', location: (car.locations || [])[0] });
  assert.equal(booking.status, 201, JSON.stringify(booking.body));
  const id = booking.body.id || booking.body._id;
  // Same car, overlapping dates: refused.
  const clash = await request(app).post('/api/bookings').set(auth)
    .send({ vehicleId: car.id, start: day(11), end: day(13), name: 'Booker Test', phone: '9876543210', location: (car.locations || [])[0] });
  assert.equal(clash.status, 409);
  const mine = await request(app).get('/api/bookings/mine').set(auth);
  assert.equal(mine.status, 200);
  assert.equal((await request(app).get(`/api/bookings/${id}`).set(auth)).status, 200);
  assert.equal((await request(app).post(`/api/bookings/${id}/cancel`).set(auth)).status, 200);

  const admin = await login({ email: 'admin@example.com', password: 'admin-password-123' });
  const adminAuth = { Authorization: `Bearer ${admin.body.token}` };
  assert.equal((await request(app).get('/api/bookings').set(adminAuth)).status, 200);
  const created = await request(app).post('/api/vehicles').set(adminAuth).send({ name: 'Test Car', brand: 'X', category: 'car', price: 500 });
  assert.equal(created.status, 201);
  const updated = await request(app).put(`/api/vehicles/${created.body.id}`).set(adminAuth).send({ price: 650 });
  assert.equal(updated.status, 200);
  assert.equal((await request(app).delete(`/api/vehicles/${created.body.id}`).set(adminAuth)).status, 200);
  assert.equal((await request(app).get('/api/bookings').set(auth)).status, 403);
});

test('mongoose 9: password reset updates the password', async () => {
  const crypto = require('crypto');
  const User = require('../models/User');
  await register({ name: 'Reset', email: 'reset@example.com', password: 'old-password-1' });
  const token = crypto.randomBytes(32).toString('base64url');
  await User.updateOne({ email: 'reset@example.com' }, { $set: {
    resetTokenHash: crypto.createHash('sha256').update(token).digest('hex'),
    resetTokenExpires: new Date(Date.now() + 6e5) } });
  const r = await request(app).post('/api/auth/reset-password').send({ token, password: 'new-password-1' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await login({ email: 'reset@example.com', password: 'new-password-1' })).status, 200);
  assert.equal((await login({ email: 'reset@example.com', password: 'old-password-1' })).status, 401);
});
