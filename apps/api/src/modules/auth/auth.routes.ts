import { Router } from 'express';
import { loginRateLimiter, registerRateLimiter } from '../../config/rateLimits.js';
import { validate } from '../../middleware/validate.js';
import { login, register } from './auth.controller.js';
import { loginRequestSchema, registerRequestSchema } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post(
  '/login',
  loginRateLimiter,
  validate({ body: loginRequestSchema }),
  login,
);

authRouter.post(
  '/register',
  registerRateLimiter,
  validate({ body: registerRequestSchema }),
  register,
);

