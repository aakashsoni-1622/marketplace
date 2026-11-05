import { Router } from 'express';
import { registerRateLimiter } from '../../config/rateLimits.js';
import { validate } from '../../middleware/validate.js';
import { register } from './auth.controller.js';
import { registerRequestSchema } from './auth.schemas.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  registerRateLimiter,
  validate({ body: registerRequestSchema }),
  register,
);
