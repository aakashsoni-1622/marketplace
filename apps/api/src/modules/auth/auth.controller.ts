import type { RequestHandler } from 'express';
import { env } from '../../config/env.js';
import type { LoginRequest, RegisterRequest } from './auth.schemas.js';
import { loginUser, registerUser } from './auth.service.js';

export const login: RequestHandler = async (req, res, next) => {
  try {
    const result = await loginUser(req.body as LoginRequest, {
      userAgent: req.get('user-agent')?.slice(0, 512),
    });

    res.cookie(env.SESSION_COOKIE_NAME, result.sessionToken, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: env.COOKIE_SAME_SITE,
      path: '/',
      maxAge: env.SESSION_ABSOLUTE_TTL_MS,
    });
    res.cookie(env.REFRESH_COOKIE_NAME, result.refreshToken, {
      httpOnly: true,
      secure: env.COOKIE_SECURE,
      sameSite: env.COOKIE_SAME_SITE,
      path: '/v1/auth',
      maxAge: env.REFRESH_TOKEN_TTL_MS,
    });

    res.status(200).json({
      user: result.user,
      message: 'Login successful',
    });
  } catch (error) {
    next(error);
  }
};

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
