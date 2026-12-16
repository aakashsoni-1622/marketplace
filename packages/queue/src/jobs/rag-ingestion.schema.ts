import { z } from 'zod';

export const ragIngestionPayloadSchema = z.object({
  noteId: z.number().int().positive(),
  userId: z.number().int().positive(),
  expectedVersion: z.number().int().positive(),
}).strict();

export const ragIngestionJobSchema =
  ragIngestionPayloadSchema.extend({
    eventId: z.string().uuid(),
  });

export type RagIngestionPayload = z.infer<
  typeof ragIngestionPayloadSchema
>;