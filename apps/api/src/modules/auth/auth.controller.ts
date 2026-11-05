import type { RequestHandler } from 'express';
import type { RegisterRequest } from './auth.schemas.js';
import { registerUser } from './auth.service.js';

export const register: RequestHandler = async (req, res, next) => {
  try {
    const user = await registerUser(req.body as RegisterRequest);

    res.status(201).json({
      user,
      message: 'Account created. Verify your email to activate it.',
    });
  } catch (error) {
    next(error);
  }
};
