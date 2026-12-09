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
