import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

// In-memory counters: correct for one API instance. When running several instances,
// switch to a shared store (Redis) so limits apply across all of them.
export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        requestId: req.id,
      },
    });
  },
});
