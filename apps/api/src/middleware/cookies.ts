import type { RequestHandler } from 'express';

// Parses the small, unsigned cookie set used by this API. Authentication is
// performed separately by matching a peppered token hash against the database.
export const parseCookies: RequestHandler = (req, _res, next) => {
  const header = req.headers.cookie;
  req.cookies = {};
  if (!header) return next();

  for (const segment of header.split(';')) {
    const separator = segment.indexOf('=');
    if (separator <= 0) continue;
    const name = segment.slice(0, separator).trim();
    const value = segment.slice(separator + 1).trim();
    if (!name) continue;
    try {
      req.cookies[name] = decodeURIComponent(value);
    } catch {
      // Ignore malformed cookie encoding; authentication will reject it.
    }
  }
  next();
};
