import { z } from 'zod';

const e164PhoneNumber = /^\+[1-9]\d{7,14}$/;

export const loginRequestSchema = z
  .object({
    email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const registerRequestSchema = z
  .object({
    fullName: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(255).transform((value) => value.toLowerCase()),
    mobile: z
      .string()
      .trim()
      .regex(e164PhoneNumber, 'must be an E.164 phone number, for example +919876543210')
      .optional(),
    password: z
      .string()
      .min(12, 'must be at least 12 characters long')
      .max(128, 'must be at most 128 characters long'),
  })
  .strict();

export type RegisterRequest = z.infer<typeof registerRequestSchema>;
