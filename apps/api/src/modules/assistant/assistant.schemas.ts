
import { z } from 'zod';

export const captureRequestSchema = z
  .object({
    text: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty')
      .max(15000, 'Message is too long'),

    timezone: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((value) => {
        try {
          Intl.DateTimeFormat('en-US', {
            timeZone: value,
          });
          return true;
        } catch {
          return false;
        }
      }, 'Invalid IANA timezone'),
  })
  .strict();

export type CaptureRequest = z.infer<
  typeof captureRequestSchema
>;

export const askAssistantRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Question must contain at least 3 characters')
    .max(15000, 'Question is too long'),

  limit: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .default(5),
}).strict();

export type AskAssistantRequest = z.infer<
  typeof askAssistantRequestSchema
>;