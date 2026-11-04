/**
 * Escape special regular expression characters in user-supplied search strings
 * to prevent malformed RegExp crashes (500) and ReDoS attacks.
 */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Return a new object containing only whitelisted keys from source.
 */
export function pickFields(source, allowedKeys) {
  const result = {};
  if (!source || typeof source !== 'object') return result;

  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(source, key) && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Parse positive integer pagination query parameters with safe upper bounds.
 */
export function parsePagination(pageRaw, limitRaw, defaultLimit = 20, maxLimit = 50) {
  const page = Math.max(1, Number.parseInt(pageRaw, 10) || 1);
  const parsedLimit = Number.parseInt(limitRaw, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, parsedLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Redact direct contact PII (email, phone) when a request is unauthenticated.
 * Authenticated campus members receive full contact details.
 */
export function sanitizeDocumentContact(doc, ownerField, isAuthenticated) {
  const obj = typeof doc?.toObject === 'function' ? doc.toObject() : { ...doc };
  if (isAuthenticated) {
    return obj;
  }

  if (obj[ownerField] && typeof obj[ownerField] === 'object') {
    const { email, phone, ...safeOwner } = obj[ownerField];
    obj[ownerField] = safeOwner;
  }

  if (obj.contactInfo && typeof obj.contactInfo === 'object') {
    obj.contactInfo = {
      preferredMethod: obj.contactInfo.preferredMethod || 'Campus Meetup',
      redacted: true,
    };
  }

  return obj;
}
