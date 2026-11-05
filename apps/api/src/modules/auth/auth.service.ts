import argon2 from 'argon2';
import { userRepository } from '../../config/database.js';
import { Errors } from '../../shared/errors.js';
import type { RegisterRequest } from './auth.schemas.js';

export async function registerUser(input: RegisterRequest) {
  const existingEmail = await userRepository.findByEmail(input.email);
  if (existingEmail) {
    throw Errors.conflict('An account with this email already exists');
  }

  if (input.mobile) {
    const existingMobile = await userRepository.findByMobile(input.mobile);
    if (existingMobile) {
      throw Errors.conflict('An account with this mobile number already exists');
    }
  }

  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  try {
    return await userRepository.createPendingUser({
      fullName: input.fullName,
      email: input.email,
      mobile: input.mobile,
      passwordHash,
    });
  } catch (error) {
    // The pre-check improves the response, but this handles concurrent requests.
    if (isUniqueConstraintError(error)) {
      throw Errors.conflict('An account with this email or mobile number already exists');
    }
    throw error;
  }
}

function isUniqueConstraintError(error: unknown): error is { code: 'P2002' } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
