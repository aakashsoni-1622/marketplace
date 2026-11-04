import { createRateLimiter } from '../middleware/rateLimit.js';

// General API limiter
export const apiRateLimiter = createRateLimiter({
  prefix: 'api',
  windowMs: 60 * 1000,
  limit: 200,
  message: 'Too many requests. Please try again later.',
});

// Login limiter
export const loginRateLimiter = createRateLimiter({
  prefix: 'login',
  windowMs: 60 * 1000,
  limit: 5,
  message: 'Too many login attempts. Please try again later.',
});

// Registration limiter
export const registerRateLimiter = createRateLimiter({
  prefix: 'register',
  windowMs: 60 * 1000,
  limit: 3,
  message: 'Too many registration attempts. Please try again later.',
});

// OTP limiter
export const otpRateLimiter = createRateLimiter({
  prefix: 'otp',
  windowMs: 60 * 1000,
  limit: 3,
  message: 'Too many OTP requests. Please try again later.',
});

// Forgot password limiter
export const forgotPasswordRateLimiter = createRateLimiter({
  prefix: 'forgot-password',
  windowMs: 5 * 60 * 1000,
  limit: 3,
  message: 'Too many forgot password requests. Please try again later.',
});

// Product listing limiter
export const productRateLimiter = createRateLimiter({
  prefix: 'products',
  windowMs: 60 * 1000,
  limit: 100,
  message: 'Too many product requests. Please try again later.',
});