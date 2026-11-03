import type { RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/**
 * Validates request parts with Zod. A failure is passed to the error handler as a 400.
 * Parsed body replaces req.body. In Express 5, req.query is read-only, so parsed query and
 * params are placed on res.locals.query and res.locals.params.
 */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    if (schemas.body) {
      const r = schemas.body.safeParse(req.body);
      if (!r.success) return next(r.error);
      req.body = r.data;
    }
    if (schemas.query) {
      const r = schemas.query.safeParse(req.query);
      if (!r.success) return next(r.error);
      res.locals.query = r.data;
    }
    if (schemas.params) {
      const r = schemas.params.safeParse(req.params);
      if (!r.success) return next(r.error);
      res.locals.params = r.data;
    }
    next();
  };
