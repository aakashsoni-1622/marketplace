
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


export const assistantMessageSchema = z
  .object({
    conversationId: z.number().int().positive().optional(),
    message: z.string().trim().min(1).max(15000),
    timezone: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((value) => {
        try {
          Intl.DateTimeFormat('en-US', { timeZone: value });
          return true;
        } catch {
          return false;
        }
      }, 'Invalid IANA timezone')
      .default('UTC'),
    limit: z.number().int().min(1).max(20).optional(),
  })
  .strict();

export type AssistantMessageRequest = z.infer<
  typeof assistantMessageSchema
>;

export const toolExecutionIdParamsSchema = z
  .object({
    toolExecutionId: z
      .string()
      .regex(/^[1-9]\d*$/, 'Invalid tool execution ID')
      .transform(Number)
      .refine(Number.isSafeInteger, 'Invalid tool execution ID'),
  })
  .strict();

export type ToolExecutionIdParams = z.infer<
  typeof toolExecutionIdParamsSchema
>;