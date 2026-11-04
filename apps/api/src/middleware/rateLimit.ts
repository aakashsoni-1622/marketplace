import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redis } from '../config/redis.js';
import type {Request, Response} from 'express';

interface RateLimitOptions {
  prefix: string;
  windowMs: number;
  limit: number;
  message?: string;
}

export function createRateLimiter({
  prefix,
  windowMs,
  limit,
  message = 'Too many requests. Please try again later.',
}: RateLimitOptions) {
  return rateLimit({
    windowMs,
    limit,

    standardHeaders: 'draft-7',
    legacyHeaders: false,

    store: new RedisStore({
      prefix: `rate-limit:${prefix}:`,
      sendCommand: (...args: string[]) =>
        redis.call(...(args as [string, ...string[]])) as Promise<number>,
    }),

    handler: (req: Request, res: Response) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
          requestId: req.id,
        },
      });
    },
  });
}