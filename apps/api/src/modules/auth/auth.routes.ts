import { Router } from 'express';
import { loginRateLimiter, registerRateLimiter } from '../../config/rateLimits.js';
import { requireCsrf } from '../../middleware/csrf.js';
import { requireSession } from '../../middleware/require-session.js';
import { validate } from '../../middleware/validate.js';
import { currentSession, login, logout, refresh, register } from './auth.controller.js';
import { loginRequestSchema, registerRequestSchema } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  loginRateLimiter,
  validate({ body: loginRequestSchema }),
  login,
);

authRouter.post('/refresh', requireCsrf, refresh);
authRouter.post('/logout', requireSession, requireCsrf, logout);
authRouter.get('/session', requireSession, currentSession);

authRouter.post(
  '/register',
  registerRateLimiter,
  validate({ body: registerRequestSchema }),
  register,
);

