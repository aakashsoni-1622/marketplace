import type { RequestHandler } from 'express';
import { authSessionRepository } from '../config/database.js';
import { env } from '../config/env.js';
import { Errors } from '../shared/errors.js';
import { hashAuthToken } from '../modules/auth/auth.tokens.js';

export const requireSession: RequestHandler = async (req, _res, next) => {
  try {
    const rawSessionToken = req.cookies[env.SESSION_COOKIE_NAME];
    
    if (!rawSessionToken) {
      throw Errors.unauthorized();
    }

    const now = new Date();

    // One database read: session + user status.
    const session =
      await authSessionRepository.findActiveWithUserByTokenHash(
        hashAuthToken('session', rawSessionToken),
        now,
      );

    if (!session) {
      throw Errors.unauthorized();
    }

    if (session.userStatus !== 'ACTIVE') {
      await authSessionRepository.revokeById(
        session.id,
        'SECURITY_EVENT',
        now,
      );

      throw Errors.unauthorized();
    }

    req.auth = {
      userId: session.userId,
      sessionId: session.id,
      tokenFamilyId: session.tokenFamilyId,
    };

    // Touch session only after the configured interval.
    const shouldTouch =
      now.getTime() - session.lastSeenAt.getTime() >=
      env.SESSION_TOUCH_INTERVAL_MS;

    if (shouldTouch) {
      const idleExpiry = new Date(
        Math.min(
          now.getTime() + env.SESSION_IDLE_TTL_MS,
          session.absoluteExpiresAt.getTime(),
        ),
      );

      const touchBefore = new Date(
        now.getTime() - env.SESSION_TOUCH_INTERVAL_MS,
      );

      void authSessionRepository
        .touchIfActive(session.id, now, idleExpiry, touchBefore)
        .catch((error) => {
          console.error('Failed to touch auth session:', error);
        });
    }

    next();
  } catch (error) {
    next(error);
  }
};