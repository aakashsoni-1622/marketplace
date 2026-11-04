import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { httpLogger } from './middleware/httpLogger.js';
import { requestId } from './middleware/requestId.js';
import { healthRouter } from './routes/health.js';
import { v1Router } from './routes/v1.js';
import { loginRateLimiter } from './config/rateLimits.js';

const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};


export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  // Order matters: request ID first so every later log line and error carries it.
  app.use(requestId);
  app.use(httpLogger);
  app.use(helmet());

  // CORS only matters for browsers (the admin web panel). Native mobile apps send no Origin
  // header and are not affected. Requests from origins outside the allow list get no CORS headers.
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        callback(null, env.CORS_ORIGINS.includes(origin));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
      maxAge: 600,
    }),
  );

  // Probes sit before the body parser and the rate limiter.
  app.use(healthRouter);

  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use('/v1', loginRateLimiter, noStore, v1Router);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
