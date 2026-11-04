import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../shared/errors.js';
import { getLogger } from '../shared/requestContext.js';

function hasClientStatus(err: unknown): err is { status: number } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number' &&
    (err as { status: number }).status >= 400 &&
    (err as { status: number }).status < 500
  );
}

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';
  let details: unknown;

  if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Invalid input';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (hasClientStatus(err)) {
    // Errors raised by Express itself, e.g. malformed JSON or a body that is too large.
    status = err.status;
    code = status === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST';
    message = status === 413 ? 'Request body is too large' : 'Malformed request';
  }

  const log = getLogger();
  if (status >= 500) {
    log.error({ err }, 'Unhandled error'); // full error and stack stay in the logs only
  } else {
    log.warn({ code, status }, 'Request rejected');
  }

  res.status(status).json({
    error: { code, message, requestId: req.id, ...(details ? { details } : {}) },
  });
};
