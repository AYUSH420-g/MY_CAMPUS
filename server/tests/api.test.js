import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.NODE_ENV = 'test';
delete process.env.MONGODB_URI;

import app from '../src/app.js';
import { connectDB, closeDB } from '../src/config/db.js';
import { seedDatabase } from '../src/seed/seedData.js';

let server;
let baseUrl;

async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

before(async () => {
  await connectDB();
  await seedDatabase();

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closeDB();
});

test('GET /api/health reports connected memory DB and /api/stats returns seeded counts', async () => {
  const health = await apiFetch('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');
  assert.equal(health.data.database.connected, true);
  assert.equal(health.data.database.mode, 'memory');

  const stats = await apiFetch('/stats');
  assert.equal(stats.status, 200);
  assert.equal(stats.data.stats.activeListings, 6);
  assert.equal(stats.data.stats.totalStudents, 3);
});

test('Auth register, login, profile update, and validation work end-to-end', async () => {
  const badReg = await apiFetch('/auth/register', {
    method: 'POST',
    body: { name: 'Short Pass', email: 'short@campus.edu', password: '123' },
  });
  assert.equal(badReg.status, 400);

  const reg = await apiFetch('/auth/register', {
    method: 'POST',
    body: {
      name: 'Priya Sharma',
      email: 'priya@campus.edu',
      password: 'password123',
      campus: 'Northwood University',
      studentId: 'NW-2026-009',
    },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.data.token);
  assert.equal(reg.data.user.email, 'priya@campus.edu');

  const me = await apiFetch('/auth/me', { token: reg.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.studentId, 'NW-2026-009');

  const badProfile = await apiFetch('/auth/profile', {
    method: 'PUT',
    token: reg.data.token,
    body: { name: '   ' },
  });
  assert.equal(badProfile.status, 400);

  const updProfile = await apiFetch('/auth/profile', {
    method: 'PUT',
    token: reg.data.token,
    body: { phone: '+91 90000 11111' },
  });
  assert.equal(updProfile.status, 200);
  assert.equal(updProfile.data.user.phone, '+91 90000 11111');
});

test('Marketplace redacts PII for guests, prevents regex crashes, and blocks mass assignment', async () => {
  // Unauthenticated fetch redacts email/phone
  const guestList = await apiFetch('/marketplace?search=[TI-84(');
  assert.equal(guestList.status, 200);

  const guestAll = await apiFetch('/marketplace');
  assert.equal(guestAll.status, 200);
  assert.ok(guestAll.data.items.length > 0);
  assert.equal(guestAll.data.items[0].contactInfo.redacted, true);
  assert.equal(guestAll.data.items[0].seller.email, undefined);

  // Login as Alex and Maya
  const alexLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'alex@campus.edu', password: 'password123' },
  });
  const mayaLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'maya@campus.edu', password: 'password123' },
  });
  const alexToken = alexLogin.data.token;
  const mayaToken = mayaLogin.data.token;

  // Authenticated fetch exposes full contact info
  const authList = await apiFetch('/marketplace', { token: alexToken });
  assert.equal(authList.status, 200);
  assert.ok(authList.data.items[0].seller.email);

  // Create listing as Alex
  const created = await apiFetch('/marketplace', {
    method: 'POST',
    token: alexToken,
    body: {
      title: 'Casio fx-991EX Scientific Calculator',
      description: 'Like new scientific calculator for engineering exams.',
      category: 'Calculators & Tech',
      listingType: 'buy',
      price: 650,
      location: 'Engineering Block',
    },
  });
  assert.equal(created.status, 201);
  const itemId = created.data.item._id;

  // Mass assignment attempt: trying to overwrite seller and views
  const tampered = await apiFetch(`/marketplace/${itemId}`, {
    method: 'PUT',
    token: alexToken,
    body: {
      price: 600,
      seller: mayaLogin.data.user.id,
      views: 99999,
    },
  });
  assert.equal(tampered.status, 200);
  assert.equal(tampered.data.item.price, 600);
  assert.equal(tampered.data.item.seller._id, alexLogin.data.user.id);
  assert.equal(tampered.data.item.views, 0);

  // Non-owner Maya cannot update or delete Alex's listing
  const mayaEdit = await apiFetch(`/marketplace/${itemId}`, {
    method: 'PUT',
    token: mayaToken,
    body: { price: 1 },
  });
  assert.equal(mayaEdit.status, 403);

  // Owner Alex deletes listing
  const deleted = await apiFetch(`/marketplace/${itemId}`, {
    method: 'DELETE',
    token: alexToken,
  });
  assert.equal(deleted.status, 200);
});

test('Lost & Found auto-matching, status transition, and reciprocal resolution integrity', async () => {
  const alexLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'alex@campus.edu', password: 'password123' },
  });
  const jordanLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'jordan@campus.edu', password: 'password123' },
  });
  const alexToken = alexLogin.data.token;
  const jordanToken = jordanLogin.data.token;

  // Alex reports a lost item, Jordan reports a matching found item
  const lostRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: alexToken,
    body: {
      type: 'lost',
      title: 'Sony WH-1000XM5 Headphones',
      description: 'Matte black Sony noise cancelling headphones left in study room.',
      category: 'Electronics & Gadgets',
      location: 'Science Library 3rd Floor',
      identifyingMarks: 'Small scratch on left earcup',
    },
  });
  assert.equal(lostRes.status, 201);
  const lostId = lostRes.data.item._id;

  const foundRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: jordanToken,
    body: {
      type: 'found',
      title: 'Found Black Sony Headphones',
      description: 'Found matte black Sony WH-1000XM5 headphones in Science Library.',
      category: 'Electronics & Gadgets',
      location: 'Science Library Reading Room',
      identifyingMarks: 'Scratch on left earcup',
    },
  });
  assert.equal(foundRes.status, 201);
  assert.equal(foundRes.data.item.status, 'matched');
  assert.ok(foundRes.data.topMatches.length > 0);
  assert.ok(foundRes.data.topMatches[0].score >= 70);
  const foundId = foundRes.data.item._id;

  // Reject self-match resolution
  const selfResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: alexToken,
    body: { matchedWithId: lostId },
  });
  assert.equal(selfResolve.status, 400);

  // Reject unauthorized resolution by non-reporter
  const unauthResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: jordanToken,
    body: { matchedWithId: foundId },
  });
  assert.equal(unauthResolve.status, 403);

  // Valid reciprocal resolution by Alex
  const resolved = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: alexToken,
    body: { matchedWithId: foundId, notes: 'Verified serial number and handed over' },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.item.status, 'resolved');
  assert.equal(resolved.data.item.matchedWith, foundId);
  assert.equal(resolved.data.item.resolutionNotes, 'Verified serial number and handed over');

  // Verify counterpart was reciprocally updated
  const foundDetail = await apiFetch(`/lost-found/${foundId}`, { token: jordanToken });
  assert.equal(foundDetail.status, 200);
  assert.equal(foundDetail.data.item.status, 'resolved');
  assert.equal(foundDetail.data.item.matchedWith._id, lostId);

  // Reject double resolution
  const doubleResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: alexToken,
    body: {},
  });
  assert.equal(doubleResolve.status, 400);
});
