
import { z } from 'zod';

export const createConversationRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),
  })
  .strict();

export const updateConversationRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(255),
  })
  .strict();

export const conversationIdParamsSchema = z
  .object({
    conversationId: z.coerce.number().int().positive(),
  })
  .strict();

export const listConversationsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export const listMessagesQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export type CreateConversationRequest = z.infer<
  typeof createConversationRequestSchema
>;

export type UpdateConversationRequest = z.infer<
  typeof updateConversationRequestSchema
>;

export type ConversationIdParams = z.infer<
  typeof conversationIdParamsSchema
>;

export type ListConversationsQuery = z.infer<
  typeof listConversationsQuerySchema
>;

export type ListMessagesQuery = z.infer<
  typeof listMessagesQuerySchema
>;
