import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stemToken,
  extractKeywords,
  calculateMatchScore,
} from '../src/services/matcherService.js';

test('stemToken normalizes plural nouns to singular', () => {
  assert.equal(stemToken('calculators'), 'calculator');
  assert.equal(stemToken('bottles'), 'bottle');
});

test('stemToken maps common campus synonyms to one word', () => {
  assert.equal(stemToken('earbuds'), 'airpods');
  assert.equal(stemToken('thermos'), 'flask');
  assert.equal(stemToken('spectacles'), 'glasses');
});

test('extractKeywords strips stop words and keeps hyphenated variations', () => {
  const tokens = extractKeywords('Lost my TI-84 Plus calculators near the library!');
  assert.ok(tokens.has('ti-84'));
  assert.ok(tokens.has('ti84'));
  assert.ok(tokens.has('calculator'));
  assert.ok(tokens.has('library'));
  assert.ok(!tokens.has('the'));
  assert.ok(!tokens.has('my'));
});

test('extractKeywords with excludeLocationNoise drops generic room/floor words', () => {
  const locTokens = extractKeywords('Engineering Building 2nd Floor Room 204', {
    excludeLocationNoise: true,
  });
  assert.ok(locTokens.has('engineering'));
  assert.ok(locTokens.has('204'));
  assert.ok(!locTokens.has('floor'));
  assert.ok(!locTokens.has('room'));
  assert.ok(!locTokens.has('2nd'));
  assert.ok(!locTokens.has('building'));
});

test('calculateMatchScore awards high confidence to matching Casio calculator pair', () => {
  const now = Date.now();
  const lost = {
    type: 'lost',
    title: 'Casio fx-991EX Scientific Calculator',
    description: 'Black scientific calculator with blue ISRO sticker.',
    category: 'Calculators',
    location: 'Resource Centre 2nd Floor',
    identifyingMarks: 'Blue ISRO sticker on cover',
    tags: ['casio', 'fx-991ex', 'black', 'resource'],
    dateOccurred: new Date(now - 2 * 86400000),
  };
  const found = {
    type: 'found',
    title: 'Found Black Casio fx-991EX Calculator with Blue Sticker',
    description: 'Found black Casio scientific calculator near printer.',
    category: 'Calculators',
    location: 'Resource Centre 2nd Floor Printer Station',
    identifyingMarks: 'Blue sticker on sliding cover',
    tags: ['calculator', 'casio', 'fx-991ex'],
    dateOccurred: new Date(now - 1 * 86400000),
  };

  const result = calculateMatchScore(lost, found);
  assert.ok(result.score >= 85, `Expected score >= 85, got ${result.score}`);
  assert.equal(result.confidence, 'high');
  assert.equal(result.breakdown.category, 35);
  assert.equal(result.breakdown.temporal, 10);
  assert.ok(result.breakdown.location >= 15);
  assert.ok(result.reasons.some((r) => r.includes('Identical Category')));
});

test('calculateMatchScore awards zero location points for generic "2nd Floor" across different buildings', () => {
  const lost = {
    type: 'lost',
    title: 'Lost umbrella',
    description: 'Small folding umbrella',
    category: 'Other',
    location: 'Engineering Building 2nd Floor',
    dateOccurred: new Date('2026-11-10T10:00:00Z'),
  };
  const found = {
    type: 'found',
    title: 'Found umbrella',
    description: 'Folding umbrella',
    category: 'Other',
    location: 'Library Building 2nd Floor',
    dateOccurred: new Date('2026-11-10T12:00:00Z'),
  };

  const result = calculateMatchScore(lost, found);
  assert.equal(result.breakdown.location, 0);
});

test('calculateMatchScore handles related categories and earbuds-to-airpods synonym', () => {
  const lost = {
    type: 'lost',
    title: 'Apple AirPods Pro Case',
    description: 'White charging case',
    category: 'Electronics & Gadgets',
    location: 'Student Union',
    dateOccurred: new Date('2026-11-10T10:00:00Z'),
  };
  const found = {
    type: 'found',
    title: 'Found Apple Earbuds Case',
    description: 'White wireless earbuds case',
    category: 'Calculators',
    location: 'Student Union Cafeteria',
    dateOccurred: new Date('2026-11-12T10:00:00Z'),
  };

  const result = calculateMatchScore(lost, found);
  assert.equal(result.breakdown.category, 22);
  assert.ok(result.matchingKeywords.includes('airpods'));
  assert.ok(result.score >= 65);
});

test('calculateMatchScore returns low confidence for completely unrelated items', () => {
  const lost = {
    type: 'lost',
    title: 'Silver Casio Watch',
    description: 'Analog wristwatch',
    category: 'Clothing & Accessories',
    location: 'Sports Ground',
    dateOccurred: new Date('2026-10-01T10:00:00Z'),
  };
  const found = {
    type: 'found',
    title: 'Red Spiral Notebook',
    description: 'Maths notes inside',
    category: 'Books & Notebooks',
    location: 'Resource Centre',
    dateOccurred: new Date('2026-11-25T10:00:00Z'),
  };

  const result = calculateMatchScore(lost, found);
  assert.equal(result.confidence, 'low');
  assert.ok(result.score < 45);
});
