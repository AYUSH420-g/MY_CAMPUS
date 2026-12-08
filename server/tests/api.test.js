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
let aaravToken;
let aaravId;
let diyaToken;
let diyaId;
let rohanToken;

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

  const [aaravRes, diyaRes, rohanRes] = await Promise.all([
    apiFetch('/auth/login', { method: 'POST', body: { email: 'aarav@campus.edu', password: 'password123' } }),
    apiFetch('/auth/login', { method: 'POST', body: { email: 'diya@campus.edu', password: 'password123' } }),
    apiFetch('/auth/login', { method: 'POST', body: { email: 'rohan@campus.edu', password: 'password123' } }),
  ]);

  aaravToken = aaravRes.data.token;
  aaravId = aaravRes.data.user.id;
  diyaToken = diyaRes.data.token;
  diyaId = diyaRes.data.user.id;
  rohanToken = rohanRes.data.token;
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
  assert.equal(health.data.database.mode, 'memory');

  const stats = await apiFetch('/stats');
  assert.equal(stats.status, 200);
  assert.equal(stats.data.stats.activeListings, 6);
  assert.equal(stats.data.stats.totalStudents, 3);
});

test('POST /api/auth/register rejects passwords shorter than 6 characters', async () => {
  const res = await apiFetch('/auth/register', {
    method: 'POST',
    body: { name: 'Short Pass', email: 'short@campus.edu', password: '123' },
  });
  assert.equal(res.status, 400);
});

test('POST /api/auth/register creates student account and GET /api/auth/me returns it', async () => {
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

  const me = await apiFetch('/auth/me', { token: reg.data.token });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.studentId, 'DAU-2026-009');
});

test('PUT /api/auth/profile rejects blank name and saves valid phone update', async () => {
  const bad = await apiFetch('/auth/profile', {
    method: 'PUT',
    token: aaravToken,
    body: { name: '   ' },
  });
  assert.equal(bad.status, 400);

  const good = await apiFetch('/auth/profile', {
    method: 'PUT',
    token: aaravToken,
    body: { phone: '+91 90000 11111' },
  });
  assert.equal(good.status, 200);
  assert.equal(good.data.user.phone, '+91 90000 11111');
});

test('GET /api/marketplace redacts seller email/phone for guests and survives regex characters', async () => {
  const safeSearch = await apiFetch('/marketplace?search=[Casio(');
  assert.equal(safeSearch.status, 200);

  const guestList = await apiFetch('/marketplace');
  assert.equal(guestList.status, 200);
  assert.equal(guestList.data.items[0].contactInfo.redacted, true);
  assert.equal(guestList.data.items[0].seller.email, undefined);
});

test('GET /api/marketplace exposes seller contact email to signed-in students', async () => {
  const authList = await apiFetch('/marketplace', { token: aaravToken });
  assert.equal(authList.status, 200);
  assert.ok(authList.data.items[0].seller.email);
});

test('POST /api/marketplace forces buy listings to flat purchase with zero deposit', async () => {
  const created = await apiFetch('/marketplace', {
    method: 'POST',
    token: aaravToken,
    body: {
      title: 'Casio fx-991EX Scientific Calculator',
      description: 'Like new calculator for engineering exams.',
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

  await apiFetch(`/marketplace/${created.data.item._id}`, { method: 'DELETE', token: aaravToken });
});

test('PUT /api/marketplace/:id blocks mass assignment and rejects non-owner edits with 403', async () => {
  const created = await apiFetch('/marketplace', {
    method: 'POST',
    token: aaravToken,
    body: {
      title: 'Discrete Maths Textbook',
      description: 'Clean hardcover copy.',
      category: 'Books',
      listingType: 'buy',
      price: 400,
    },
  });
  const itemId = created.data.item._id;

  const tampered = await apiFetch(`/marketplace/${itemId}`, {
    method: 'PUT',
    token: aaravToken,
    body: { price: 350, seller: diyaId, views: 99999 },
  });
  assert.equal(tampered.status, 200);
  assert.equal(tampered.data.item.price, 350);
  assert.equal(tampered.data.item.seller._id, aaravId);
  assert.equal(tampered.data.item.views, 0);

  const nonOwner = await apiFetch(`/marketplace/${itemId}`, {
    method: 'PUT',
    token: diyaToken,
    body: { price: 1 },
  });
  assert.equal(nonOwner.status, 403);

  await apiFetch(`/marketplace/${itemId}`, { method: 'DELETE', token: aaravToken });
});

test('DELETE /api/marketplace/:id lets the owner remove their listing', async () => {
  const created = await apiFetch('/marketplace', {
    method: 'POST',
    token: aaravToken,
    body: {
      title: 'Hostel Table Lamp',
      description: 'LED study lamp.',
      category: 'Dorm & Room Gear',
      listingType: 'buy',
      price: 299,
    },
  });
  const deleted = await apiFetch(`/marketplace/${created.data.item._id}`, {
    method: 'DELETE',
    token: aaravToken,
  });
  assert.equal(deleted.status, 200);
});

test('Auto-Matcher pairs opposite-type reports on same campus and excludes other campuses', async () => {
  const otherCampusReg = await apiFetch('/auth/register', {
    method: 'POST',
    body: {
      name: 'Kabir Verma',
      email: 'kabir@other.edu',
      password: 'password123',
      campus: 'Other Engineering College',
    },
  });

  const lostRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: aaravToken,
    body: {
      type: 'lost',
      title: 'Sony WH-1000XM5 Headphones',
      description: 'Matte black Sony noise cancelling headphones in study room.',
      category: 'Electronics & Gadgets',
      location: 'Resource Centre 3rd Floor',
      identifyingMarks: 'Scratch on left earcup',
    },
  });
  const otherCampusFound = await apiFetch('/lost-found', {
    method: 'POST',
    token: otherCampusReg.data.token,
    body: {
      type: 'found',
      title: 'Found Sony WH-1000XM5 Headphones',
      description: 'Matte black Sony headphones.',
      category: 'Electronics & Gadgets',
      location: 'Resource Centre',
    },
  });
  const sameCampusFound = await apiFetch('/lost-found', {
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

  assert.equal(sameCampusFound.status, 201);
  assert.equal(sameCampusFound.data.item.status, 'matched');
  assert.ok(sameCampusFound.data.topMatches.every((m) => m.item.type === 'lost'));
  assert.ok(sameCampusFound.data.topMatches.every((m) => m.item._id !== otherCampusFound.data.item._id));

  await apiFetch(`/lost-found/${lostRes.data.item._id}`, { method: 'DELETE', token: aaravToken });
  await apiFetch(`/lost-found/${sameCampusFound.data.item._id}`, { method: 'DELETE', token: rohanToken });
  await apiFetch(`/lost-found/${otherCampusFound.data.item._id}`, { method: 'DELETE', token: otherCampusReg.data.token });
});

test('PUT /api/lost-found/:id/resolve blocks invalid resolves, links both reports, and hides resolved items', async () => {
  const lostRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: aaravToken,
    body: {
      type: 'lost',
      title: 'JBL Tune 760NC Headphones',
      description: 'Blue JBL headphones left in CEP.',
      category: 'Electronics & Gadgets',
      location: 'CEP Ground Floor',
    },
  });
  const foundRes = await apiFetch('/lost-found', {
    method: 'POST',
    token: rohanToken,
    body: {
      type: 'found',
      title: 'Found Blue JBL Headphones',
      description: 'Blue JBL headphones found near CEP.',
      category: 'Electronics & Gadgets',
      location: 'CEP Lobby',
    },
  });
  const lostId = lostRes.data.item._id;
  const foundId = foundRes.data.item._id;

  const selfResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: aaravToken,
    body: { matchedWithId: lostId },
  });
  assert.equal(selfResolve.status, 400);

  const nonOwner = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: rohanToken,
    body: { matchedWithId: foundId },
  });
  assert.equal(nonOwner.status, 403);

  const resolved = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: aaravToken,
    body: { matchedWithId: foundId, notes: 'Verified serial number' },
  });
  assert.equal(resolved.status, 200);
  assert.equal(resolved.data.item.status, 'resolved');
  assert.equal(resolved.data.item.matchedWith, foundId);

  const foundDetail = await apiFetch(`/lost-found/${foundId}`, { token: rohanToken });
  assert.equal(foundDetail.data.item.status, 'resolved');
  assert.equal(foundDetail.data.item.matchedWith._id, lostId);

  const doubleResolve = await apiFetch(`/lost-found/${lostId}/resolve`, {
    method: 'PUT',
    token: aaravToken,
    body: {},
  });
  assert.equal(doubleResolve.status, 400);

  const newLost = await apiFetch('/lost-found', {
    method: 'POST',
    token: aaravToken,
    body: {
      type: 'lost',
      title: 'JBL Tune 760NC Headphones',
      description: 'Blue JBL headphones near CEP.',
      category: 'Electronics & Gadgets',
      location: 'CEP Lobby',
    },
  });
  const matches = await apiFetch(`/lost-found/${newLost.data.item._id}/matches`, { token: aaravToken });
  assert.ok(matches.data.matches.every((m) => m.item._id !== foundId));
});
