import type { RequestHandler } from 'express';

import {
  httpRequestsTotal,
  httpRequestDuration,
} from './metrics.js';

export const metricsMiddleware: RequestHandler = (
  req,
  res,
  next,
) => {
  if (req.path === '/metrics') {
    return next();
  }

  const endTimer = httpRequestDuration.startTimer();

  res.on('finish', () => {
    // Use route templates, not actual URLs containing IDs.
    const route = req.route?.path
      ? `${req.baseUrl}${req.route.path}`
      : 'unmatched';

    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode),
    };

    httpRequestsTotal.inc(labels);

    // Records request duration.
    endTimer(labels);
  });

  next();
};