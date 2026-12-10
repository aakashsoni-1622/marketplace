import type { RequestHandler } from 'express';
import { authSessionRepository, refreshTokenRepository } from '../../config/database.js';
import { env } from '../../config/env.js';
import { Errors } from '../../shared/errors.js';
import type { LoginRequest, RegisterRequest } from './auth.schemas.js';
import { generateCsrfToken } from './auth.tokens.js';
import { loginUser, refreshSession, registerUser } from './auth.service.js';

export const login: RequestHandler = async (req, res, next) => {
  try {
    const result = await loginUser(req.body as LoginRequest, {
      userAgent: req.get('user-agent')?.slice(0, 512),
    });

    setAuthCookies(res, result);
    res.cookie(env.CSRF_COOKIE_NAME, generateCsrfToken(), cookieOptions('/', result.sessionExpiresAt, false));

    res.status(200).json({
      user: result.user,
      message: 'Login successful',
    });
  } catch (error) {
    next(error);
  }
};

export const refresh: RequestHandler = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies[env.REFRESH_COOKIE_NAME];
    if (!rawRefreshToken) throw Errors.unauthorized();

    const result = await refreshSession(rawRefreshToken);
    setAuthCookies(res, result);
    res.status(200).json({ message: 'Session refreshed' });
  } catch (error) {
    next(error);
  }
};

export const logout: RequestHandler = async (req, res, next) => {
  try {
    const now = new Date();
    await Promise.all([
      authSessionRepository.revokeFamily(req.auth!.tokenFamilyId, 'LOGOUT', now),
      refreshTokenRepository.revokeFamily(req.auth!.tokenFamilyId, now),
    ]);
    clearAuthCookies(res);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const currentSession: RequestHandler = (req, res) => {
  res.status(200).json({ authenticated: true, userId: req.auth!.userId });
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

function setAuthCookies(
  res: Parameters<RequestHandler>[1],
  result: {
    sessionToken: string;
    refreshToken: string;
    sessionExpiresAt: Date;
    refreshTokenExpiresAt: Date;
  },
): void {
  res.cookie(
    env.SESSION_COOKIE_NAME,
    result.sessionToken,
    cookieOptions('/', result.sessionExpiresAt, true),
  );
  res.cookie(
    env.REFRESH_COOKIE_NAME,
    result.refreshToken,
    cookieOptions('/v1/auth', result.refreshTokenExpiresAt, true),
  );
}

function clearAuthCookies(res: Parameters<RequestHandler>[1]): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, cookieOptions('/', new Date(), true));
  res.clearCookie(env.REFRESH_COOKIE_NAME, cookieOptions('/v1/auth', new Date(), true));
  res.clearCookie(env.CSRF_COOKIE_NAME, cookieOptions('/', new Date(), false));
}

function cookieOptions(path: string, expiresAt: Date, httpOnly: boolean) {
  return {
    httpOnly,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path,
    maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  } as const;
}
