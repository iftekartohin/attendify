// Shared pagination for list endpoints.
//
// Usage:  GET /api/courses?page=2&limit=10
// Response adds:  pagination: { page, limit, total, totalPages,
//                               hasNextPage, hasPrevPage }
//
// Backward compatible: when neither `page` nor `limit` is given, the full
// list is returned exactly as before (existing callers keep working) and
// the pagination object simply describes that single page. Endpoints that
// historically capped results (notifications, canteen orders: 100) pass
// { defaultLimit: 100 } so the old cap is preserved when no page is asked
// for, while explicit paging can still walk the whole collection.

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 10;

const badRequest = (message) => {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
};

const parsePositiveInt = (value, name) => {
  if (!/^\d+$/.test(String(value))) {
    throw badRequest(`${name} must be a positive integer.`);
  }
  const n = Number(value);
  if (n < 1) throw badRequest(`${name} must be a positive integer.`);
  return n;
};

// Parse ?page=&limit= from the request. Throws a 400 error on bad input
// (page=0, limit=abc, ...) so validation failures are explicit.
const parsePagination = (req, { defaultLimit = null } = {}) => {
  const query = req.query || {};
  const requested = query.page !== undefined || query.limit !== undefined;
  const page = query.page !== undefined ? parsePositiveInt(query.page, 'page') : 1;
  let limit = null; // null = return everything (backward compatible)
  if (query.limit !== undefined) {
    limit = Math.min(parsePositiveInt(query.limit, 'limit'), MAX_LIMIT);
  } else if (requested) {
    limit = DEFAULT_LIMIT;
  } else if (defaultLimit) {
    limit = defaultLimit;
  }
  const skip = limit ? (page - 1) * limit : 0;

  return {
    requested,
    page,
    limit,
    skip,
    // Apply skip/limit to a Mongoose query (no-op when returning all).
    apply(queryBuilder) {
      return limit ? queryBuilder.skip(skip).limit(limit) : queryBuilder;
    },
    // Slice an in-memory array (already-shaped lists).
    slice(items) {
      return limit ? items.slice(skip, skip + limit) : items;
    },
    // Build the pagination metadata object for the response.
    meta(total, returnedCount) {
      const effectiveLimit = limit || returnedCount || total;
      const totalPages = total === 0 ? 0 : Math.ceil(total / (effectiveLimit || 1));
      return {
        page,
        limit: effectiveLimit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1 && totalPages > 0,
      };
    },
  };
};

// Convenience for in-memory arrays: returns { items, pagination }.
const paginateArray = (req, items, options) => {
  const pg = parsePagination(req, options);
  const pageItems = pg.slice(items);
  return { items: pageItems, pagination: pg.meta(items.length, pageItems.length) };
};

module.exports = { parsePagination, paginateArray, MAX_LIMIT, DEFAULT_LIMIT };
