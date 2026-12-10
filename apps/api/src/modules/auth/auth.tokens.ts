import { createHmac, randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';

export type AuthTokenType = 'session' | 'refresh';

export function generateOpaqueToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashAuthToken(type: AuthTokenType, token: string): string {
  return createHmac('sha256', env.AUTH_TOKEN_PEPPER)
    .update(`${type}:${token}`)
    .digest('hex');
}

export function generateCsrfToken(): string {
  return randomBytes(32).toString('base64url');
}
