import { z } from 'zod';

export const ragIngestionJobSchema = z.object({
  eventId: z.string().uuid(),
  noteId: z.number().int().positive(),
  userId: z.number().int().positive(),
  expectedVersion: z.number().int().positive(),
}).strict();