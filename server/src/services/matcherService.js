import LostFoundItem from '../models/LostFoundItem.js';
import { sanitizeDocumentContact } from '../utils/sanitize.js';

// Common stop words to exclude from keyword extraction
const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  'is', 'it', 'this', 'that', 'my', 'i', 'was', 'were', 'lost', 'found', 'please',
  'help', 'near', 'from', 'around', 'about', 'some', 'has', 'have', 'had', 'any',
  'left', 'behind', 'missing', 'item', 'someone', 'may', 'have', 'got', 'very',
]);

// Generic spatial words that should not match across completely unrelated buildings
const LOCATION_STOP_WORDS = new Set([
  'floor', 'room', 'rm', 'building', 'bldg', 'block', 'area', 'zone', 'spot',
  'near', 'next', 'inside', 'outside', 'bench', 'desk', 'table', 'chair', 'seat',
  'station', 'corner', 'front', 'back', 'main', 'campus', 'study', 'center',
  '1st', '2nd', '3rd', '4th', '5th', 'first', 'second', 'third', 'ground', 'north',
  'south', 'east', 'west', 'upper', 'lower', 'side',
]);

// Synonym canonicalization so semantically equivalent campus items still align
const SYNONYM_MAP = {
  earbuds: 'airpods',
  earbud: 'airpods',
  earphone: 'airpods',
  earphones: 'airpods',
  airpod: 'airpods',
  thermos: 'flask',
  tumbler: 'bottle',
  spectacles: 'glasses',
  eyeglass: 'glasses',
  eyeglasses: 'glasses',
  rucksack: 'backpack',
  bagpack: 'backpack',
  keychain: 'key',
  keys: 'key',
  notebook: 'book',
  textbook: 'book',
  calculator: 'calculator',
  calc: 'calculator',
  wallet: 'wallet',
  purse: 'wallet',
  charger: 'charger',
  adapter: 'charger',
};

// High-value brand / distinctive campus item tokens
const BRAND_TOKENS = new Set([
  'apple', 'macbook', 'airpods', 'iphone', 'ipad', 'dell', 'hp', 'lenovo', 'asus', 'sony',
  'casio', 'fx-991ex', 'texas', 'instruments', 'ti', 'ti84', 'ti-84', 'ti83', 'ti-83',
  'hydro', 'flask', 'milton', 'thermosteel', 'cello', 'borosil', 'yeti', 'stanley',
  'camelbak', 'nike', 'adidas', 'north', 'face', 'jansport', 'anker', 'portronics',
  'oneplus', 'boat', 'realme', 'bajaj', 'classmate', 'samsung', 'bose', 'jbl',
  'logitech', 'kindle', 'canon', 'nikon',
]);

const COLOR_TOKENS = new Set([
  'black', 'white', 'blue', 'navy', 'red', 'green', 'yellow', 'silver', 'grey', 'gray',
  'gold', 'pink', 'purple', 'orange', 'brown', 'matte', 'metallic', 'rose', 'teal', 'beige',
]);

/**
 * Lightweight plural/suffix normalizer for campus item nouns
 */
export function stemToken(token) {
  let t = token;
  if (t.length > 4 && t.endsWith('ies')) {
    t = `${t.slice(0, -3)}y`;
  } else if (/(ches|shes|xes|zes|sses)$/.test(t) && t.length > 4) {
    t = t.slice(0, -2);
  } else if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) {
    t = t.slice(0, -1);
  }
  return SYNONYM_MAP[t] || SYNONYM_MAP[token] || t;
}

/**
 * Tokenize a text string into normalized, cleaned, stemmed keywords
 */
export function extractKeywords(text = '', { excludeLocationNoise = false } = {}) {
  if (!text) return new Set();
  const cleaned = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/);

  const tokens = new Set();
  for (const raw of cleaned) {
    const trimmed = raw.trim();
    if (trimmed.length <= 1 || STOP_WORDS.has(trimmed)) continue;
    if (excludeLocationNoise && LOCATION_STOP_WORDS.has(trimmed)) continue;

    tokens.add(trimmed);
    const stemmed = stemToken(trimmed);
    if (stemmed && !STOP_WORDS.has(stemmed) && (!excludeLocationNoise || !LOCATION_STOP_WORDS.has(stemmed))) {
      tokens.add(stemmed);
    }

    // Also add hyphen-stripped version if applicable (e.g. ti-84 -> ti84)
    if (trimmed.includes('-')) {
      const compact = trimmed.replace(/-/g, '');
      tokens.add(compact);
    }
  }
  return tokens;
}

/**
 * Calculate match score between two lost/found items
 */
export function calculateMatchScore(targetItem, candidateItem) {
  let categoryScore = 0;
  let textualScore = 0;
  let locationScore = 0;
  let temporalScore = 0;
  const reasons = [];

  const targetCat = targetItem.category || '';
  const candidateCat = candidateItem.category || '';

  // 1. Category Matching (up to 35 points)
  if (targetCat && targetCat === candidateCat) {
    categoryScore = 35;
    reasons.push(`Identical Category (${targetCat})`);
  } else if (
    (targetCat.includes('Electronics') && candidateCat.includes('Calculators')) ||
    (targetCat.includes('Calculators') && candidateCat.includes('Electronics'))
  ) {
    categoryScore = 22;
    reasons.push(`Related Category (${targetCat} ↔ ${candidateCat})`);
  } else if (
    (targetCat.includes('Bags') && candidateCat.includes('Clothing')) ||
    (targetCat.includes('Clothing') && candidateCat.includes('Bags'))
  ) {
    categoryScore = 20;
    reasons.push(`Related Category (${targetCat} ↔ ${candidateCat})`);
  }

  // 2. Text & Keyword Similarity (up to 35 points)
  const targetText = `${targetItem.title || ''} ${targetItem.description || ''} ${(targetItem.tags || []).join(' ')} ${targetItem.identifyingMarks || ''}`;
  const candidateText = `${candidateItem.title || ''} ${candidateItem.description || ''} ${(candidateItem.tags || []).join(' ')} ${candidateItem.identifyingMarks || ''}`;

  const targetTokens = extractKeywords(targetText);
  const candidateTokens = extractKeywords(candidateText);

  const intersection = new Set([...targetTokens].filter((t) => candidateTokens.has(t)));
  const matchingKeywords = Array.from(intersection);

  if (intersection.size > 0) {
    const baseTextScore = Math.min(25, intersection.size * 6);
    textualScore += baseTextScore;

    const brandMatches = matchingKeywords.filter((k) => BRAND_TOKENS.has(k));
    const colorMatches = matchingKeywords.filter((k) => COLOR_TOKENS.has(k));

    if (brandMatches.length > 0) {
      textualScore += 6;
      reasons.push(`Shared brand/model: ${brandMatches.join(', ')}`);
    }
    if (colorMatches.length > 0) {
      textualScore += 4;
      reasons.push(`Matching color: ${colorMatches.join(', ')}`);
    }

    textualScore = Math.min(35, textualScore);
    const previewKeywords = matchingKeywords.slice(0, 4).join(', ');
    reasons.push(`Keyword overlap: ${previewKeywords}`);
  }

  // 3. Location Matching (up to 20 points, filtering generic words like "floor", "room", "2nd")
  const targetLocTokens = extractKeywords(targetItem.location, { excludeLocationNoise: true });
  const candidateLocTokens = extractKeywords(candidateItem.location, { excludeLocationNoise: true });
  const locIntersection = new Set([...targetLocTokens].filter((t) => candidateLocTokens.has(t)));

  if (locIntersection.size > 0) {
    locationScore = locIntersection.size === 1 ? 15 : 20;
    reasons.push(`Location proximity: ${Array.from(locIntersection).join(', ')}`);
  }

  // 4. Temporal Closeness (up to 10 points)
  if (targetItem.dateOccurred && candidateItem.dateOccurred) {
    const targetDate = new Date(targetItem.dateOccurred).getTime();
    const candidateDate = new Date(candidateItem.dateOccurred).getTime();
    if (!Number.isNaN(targetDate) && !Number.isNaN(candidateDate)) {
      const diffDays = Math.abs(targetDate - candidateDate) / (1000 * 60 * 60 * 24);

      if (diffDays <= 3) {
        temporalScore = 10;
        reasons.push('Dates occurred within 3 days');
      } else if (diffDays <= 7) {
        temporalScore = 7;
        reasons.push('Dates occurred within 1 week');
      } else if (diffDays <= 14) {
        temporalScore = 4;
        reasons.push('Dates occurred within 2 weeks');
      }
    }
  }

  const score = Math.min(100, Math.round(categoryScore + textualScore + locationScore + temporalScore));

  let confidence = 'low';
  if (score >= 70) {
    confidence = 'high';
  } else if (score >= 45) {
    confidence = 'medium';
  }

  return {
    score,
    confidence,
    reasons,
    matchingKeywords,
    breakdown: {
      category: categoryScore,
      textual: textualScore,
      location: locationScore,
      temporal: temporalScore,
    },
  };
}

/**
 * Find smart matches for a specific item.
 * If item is 'lost', search 'found' items (and vice versa).
 */
export async function findMatchesForItem(itemId, minScore = 30, limit = 5, { isAuthenticated = true } = {}) {
  const rawTargetItem = await LostFoundItem.findById(itemId).populate(
    'reporter',
    'name email phone avatar campus'
  );
  if (!rawTargetItem) {
    const err = new Error('Lost & Found item not found.');
    err.statusCode = 404;
    throw err;
  }

  const counterpartType = rawTargetItem.type === 'lost' ? 'found' : 'lost';
  const query = {
    type: counterpartType,
    status: { $in: ['open', 'matched'] },
  };

  if (rawTargetItem.campus) {
    query.campus = rawTargetItem.campus;
  }

  const candidates = await LostFoundItem.find(query).populate(
    'reporter',
    'name email phone avatar campus'
  );

  const matches = [];

  for (const candidate of candidates) {
    const analysis = calculateMatchScore(rawTargetItem, candidate);
    if (analysis.score >= minScore) {
      matches.push({
        item: sanitizeDocumentContact(candidate, 'reporter', isAuthenticated),
        score: analysis.score,
        confidence: analysis.confidence,
        reasons: analysis.reasons,
        matchingKeywords: analysis.matchingKeywords,
        breakdown: analysis.breakdown,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);

  return {
    targetItem: sanitizeDocumentContact(rawTargetItem, 'reporter', isAuthenticated),
    matches: matches.slice(0, limit),
    totalMatchesFound: matches.length,
  };
}
