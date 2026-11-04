import { pinoHttp } from 'pino-http';
import type { Request } from 'express';
import { logger } from '../shared/logger.js';

export const httpLogger = pinoHttp({
  logger,
  genReqId: (req) => (req as Request).id,
  customProps: (req) => ({ requestId: (req as Request).id }),
  customLogLevel: (_req, res, err) => {
    if (err || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  // Probes run every few seconds and would drown real traffic.
  autoLogging: { ignore: (req) => req.url === '/healthz' || req.url === '/readyz' },
  serializers: {
    // Log the path only. Query strings can carry personal or sensitive data.
    req: (req) => ({ id: req.id, method: req.method, path: String(req.url ?? '').split('?')[0] }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});
