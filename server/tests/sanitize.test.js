import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeRegex,
  pickFields,
  parsePagination,
  sanitizeDocumentContact,
} from '../src/utils/sanitize.js';

test('escapeRegex escapes special regex characters safely', () => {
  const escaped = escapeRegex('[Casio] (fx-991EX)?*');
  assert.doesNotThrow(() => new RegExp(escaped, 'i'));
  assert.equal(escaped, '\\[Casio\\] \\(fx-991EX\\)\\?\\*');
});

test('pickFields keeps only whitelisted keys and drops protected ones', () => {
  const input = { title: 'Maths Book', price: 300, seller: 'fake-id', views: 9999 };
  const cleaned = pickFields(input, ['title', 'price']);
  assert.deepEqual(cleaned, { title: 'Maths Book', price: 300 });
  assert.equal(cleaned.seller, undefined);
  assert.equal(cleaned.views, undefined);
});

test('parsePagination enforces page >= 1 and caps limit at maxLimit', () => {
  assert.deepEqual(parsePagination('0', '500', 20, 50), {
    page: 1,
    limit: 50,
    skip: 0,
  });
  assert.deepEqual(parsePagination('3', '10', 20, 50), {
    page: 3,
    limit: 10,
    skip: 20,
  });
});

test('sanitizeDocumentContact redacts email and phone for guests', () => {
  const doc = {
    title: 'Calculator',
    seller: { name: 'Aarav Mehta', email: 'aarav@campus.edu', phone: '+91 98765 43210' },
    contactInfo: { email: 'aarav@campus.edu', phone: '+91 98765 43210', preferredMethod: 'WhatsApp' },
  };
  const safe = sanitizeDocumentContact(doc, 'seller', false);
  assert.equal(safe.seller.name, 'Aarav Mehta');
  assert.equal(safe.seller.email, undefined);
  assert.equal(safe.seller.phone, undefined);
  assert.equal(safe.contactInfo.redacted, true);
  assert.equal(safe.contactInfo.preferredMethod, 'WhatsApp');
});

test('sanitizeDocumentContact preserves full contact details for signed-in students', () => {
  const doc = {
    title: 'Calculator',
    seller: { name: 'Aarav Mehta', email: 'aarav@campus.edu', phone: '+91 98765 43210' },
    contactInfo: { email: 'aarav@campus.edu', phone: '+91 98765 43210', preferredMethod: 'Email' },
  };
  const full = sanitizeDocumentContact(doc, 'seller', true);
  assert.equal(full.seller.email, 'aarav@campus.edu');
  assert.equal(full.contactInfo.phone, '+91 98765 43210');
});
