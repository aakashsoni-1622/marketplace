import { Router } from 'express';
import { lifecycle } from '../shared/lifecycle.js';

export const healthRouter = Router();

// Liveness: the process is up.
healthRouter.get('/healthz', (_req, res) => {
  res.json({ status: 'ok' });
});

// Readiness: safe to send traffic. Reports not-ready while shutting down.
// TODO: when PostgreSQL and Redis are added, check them here.
healthRouter.get('/readyz', (_req, res) => {
  if (lifecycle.shuttingDown) {
    res.status(503).json({ status: 'shutting_down' });
    return;
  }
  res.json({ status: 'ok' });
});
