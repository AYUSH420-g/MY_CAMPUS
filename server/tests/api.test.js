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
      campus: 'Dhirubhai Ambani University',
      studentId: 'DAU-2026-009',
    },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.data.token);
  assert.equal(reg.data.user.email, 'priya@campus.edu');

  const me = await apiFetch('/auth/me', { token: reg.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.studentId, 'DAU-2026-009');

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
  const guestList = await apiFetch('/marketplace?search=[Casio(');
  assert.equal(guestList.status, 200);

  const guestAll = await apiFetch('/marketplace');
  assert.equal(guestAll.status, 200);
  assert.ok(guestAll.data.items.length > 0);
  assert.equal(guestAll.data.items[0].contactInfo.redacted, true);
  assert.equal(guestAll.data.items[0].seller.email, undefined);

  // Login as Aarav and Diya
  const aaravLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'aarav@campus.edu', password: 'password123' },
  });
  const diyaLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'diya@campus.edu', password: 'password123' },
  });
  const aaravToken = aaravLogin.data.token;
  const diyaToken = diyaLogin.data.token;

  // Authenticated fetch exposes full contact info
  const authList = await apiFetch('/marketplace', { token: aaravToken });
  assert.equal(authList.status, 200);
  assert.ok(authList.data.items[0].seller.email);

  // Create flat purchase listing as Aarav (verifies buy listings strip rentalPeriod and deposit)
  const created = await apiFetch('/marketplace', {
    method: 'POST',
    token: aaravToken,
    body: {
      title: 'Casio fx-991EX Scientific Calculator',
      description: 'Like new scientific calculator for engineering exams.',
      category: 'Calculators & Tech',
      listingType: 'buy',
      price: 650,
      rentalPeriod: 'per month',
      deposit: 300,
      location: 'Academic Block 2',
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.item.rentalPeriod, 'flat purchase');
  assert.equal(created.data.item.deposit, 0);
  const itemId = created.data.item._id;

  // Mass assignment attempt: trying to overwrite seller and views
  const tampered = await apiFetch(`/marketplace/${itemId}`, {
    method: 'PUT',
    token: aaravToken,
    body: {
      price: 600,
      seller: diyaLogin.data.user.id,
      views: 99999,
    },
  });
  assert.equal(tampered.status, 200);
  assert.equal(tampered.data.item.price, 600);
  assert.equal(tampered.data.item.seller._id, aaravLogin.data.user.id);
  assert.equal(tampered.data.item.views, 0);

  // Non-owner Diya cannot update or delete Aarav's listing
  const diyaEdit = await apiFetch(`/marketplace/${itemId}`, {
    method: 'PUT',
    token: diyaToken,
    body: { price: 1 },
  });
  assert.equal(diyaEdit.status, 403);

  // Owner Aarav deletes listing
  const deleted = await apiFetch(`/marketplace/${itemId}`, {
    method: 'DELETE',
    token: aaravToken,
  });
  assert.equal(deleted.status, 200);
});

test('Lost & Found auto-matching, status transition, and reciprocal resolution integrity', async () => {
  const aaravLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'aarav@campus.edu', password: 'password123' },
  });
  const rohanLogin = await apiFetch('/auth/login', {
    method: 'POST',
    body: { email: 'rohan@campus.edu', password: 'password123' },
  });
  const aaravToken = aaravLogin.data.token;
  const rohanToken = rohanLogin.data.token;

  // Aarav reports a lost item, Rohan reports a matching found item
  const lostRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: aaravToken,
    body: {
      type: 'lost',
      title: 'Sony WH-1000XM5 Headphones',
      description: 'Matte black Sony noise cancelling headphones left in study room.',
      category: 'Electronics & Gadgets',
      location: 'Resource Centre 3rd Floor',
      identifyingMarks: 'Small scratch on left earcup',
    },
  });
  assert.equal(lostRes.status, 201);
  const lostId = lostRes.data.item._id;

  const foundRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: rohanToken,
    body: {
      type: 'found',
      title: 'Found Black Sony Headphones',
      description: 'Found matte black Sony WH-1000XM5 headphones in Resource Centre.',
      category: 'Electronics & Gadgets',
      location: 'Resource Centre Reading Room',
      identifyingMarks: 'Scratch on left earcup',
    },
  });
  assert.equal(foundRes.status, 201);
  assert.equal(foundRes.data.item.status, 'matched');
  assert.ok(foundRes.data.topMatches.length > 0);
  assert.ok(foundRes.data.topMatches[0].score >= 70);
  assert.ok(foundRes.data.topMatches.every((m) => m.item.type === 'lost'));
  const foundId = foundRes.data.item._id;

  // Reject self-match resolution
  const selfResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: aaravToken,
    body: { matchedWithId: lostId },
  });
  assert.equal(selfResolve.status, 400);

  // Reject unauthorized resolution by non-reporter
  const unauthResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: rohanToken,
    body: { matchedWithId: foundId },
  });
  assert.equal(unauthResolve.status, 403);

  // Valid reciprocal resolution by Aarav
  const resolved = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: aaravToken,
    body: { matchedWithId: foundId, notes: 'Verified serial number and handed over' },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.item.status, 'resolved');
  assert.equal(resolved.data.item.matchedWith, foundId);
  assert.equal(resolved.data.item.resolutionNotes, 'Verified serial number and handed over');

  // Verify counterpart was reciprocally updated
  const foundDetail = await apiFetch(`/lost-found/${foundId}`, { token: rohanToken });
  assert.equal(foundDetail.status, 200);
  assert.equal(foundDetail.data.item.status, 'resolved');
  assert.equal(foundDetail.data.item.matchedWith._id, lostId);

  // Reject double resolution
  const doubleResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: aaravToken,
    body: {},
  });
  assert.equal(doubleResolve.status, 400);

  // Verify resolved report is excluded from future auto-matcher results
  const secondLost = await apiFetch('/lost-found', {
    method: 'POST',
    token: aaravToken,
    body: {
      type: 'lost',
      title: 'Sony WH-1000XM5 Headphones',
      description: 'Matte black Sony noise cancelling headphones in Resource Centre.',
      category: 'Electronics & Gadgets',
      location: 'Resource Centre Reading Room',
    },
  });
  const matchesAfterResolve = await apiFetch(`/lost-found/${secondLost.data.item._id}/matches`, {
    token: aaravToken,
  });
  assert.equal(matchesAfterResolve.status, 200);
  assert.ok(matchesAfterResolve.data.matches.every((m) => m.item._id !== foundId));
});
