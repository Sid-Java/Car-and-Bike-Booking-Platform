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
