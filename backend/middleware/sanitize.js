// NoSQL-injection protection.
//
// Rejects any request whose body, query string or route params contain a
// MongoDB operator key (anything starting with "$", e.g. { "email":
// { "$gt": "" } } or ?email[$gt]=), a dotted key (e.g. "a.b", which can
// reach into sub-documents) or a prototype-pollution key
// (__proto__ / constructor / prototype), at any nesting depth.
//
// Legitimate Attendify payloads never use such keys, so rejecting with
// 400 (instead of silently stripping) makes attacks visible in tests/logs
// and avoids surprising half-applied updates.

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const findForbiddenKey = (value, depth = 0) => {
  if (!value || typeof value !== 'object' || depth > 20) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findForbiddenKey(item, depth + 1);
      if (hit) return hit;
    }
    return null;
  }
  for (const key of Object.keys(value)) {
    // '$' anywhere in a key: covers { $gt: ... } bodies and bracket-style
    // query keys like "email[$gt]" (Express's simple query parser keeps
    // those as one literal key). Legitimate field names never contain $.
    if (key.includes('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) {
      return key;
    }
    const hit = findForbiddenKey(value[key], depth + 1);
    if (hit) return hit;
  }
  return null;
};

const sanitizeInput = (req, res, next) => {
  const badKey = findForbiddenKey(req.body)
    || findForbiddenKey(req.query)
    || findForbiddenKey(req.params);
  if (badKey) {
    return res.status(400).json({
      message: `Invalid input: the field "${badKey}" is not allowed.`,
    });
  }
  return next();
};

module.exports = { sanitizeInput, findForbiddenKey };
