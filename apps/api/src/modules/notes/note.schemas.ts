
import { z } from 'zod';

export const noteContentFormatSchema = z.enum([
  'PLAIN_TEXT',
  'MARKDOWN',
]);

export const noteStatusSchema = z.enum([
  'ACTIVE',
  'ARCHIVED',
]);

export const createNoteRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(255),
    content: z.string().min(1).max(100_000),

    contentFormat: noteContentFormatSchema.optional(),

    category: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .nullable()
      .optional(),
  })
  .strict();

export const updateNoteRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(255).optional(),

    content: z.string().min(1).max(100_000).optional(),

    contentFormat: noteContentFormatSchema.optional(),

    category: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .nullable()
      .optional(),

    status: noteStatusSchema.optional(),

    expectedVersion: z.number().int().positive().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).some((key) => key !== 'expectedVersion'),
    {
      message: 'At least one field must be provided for update',
    },
  );

export const noteIdParamsSchema = z
  .object({
    noteId: z.coerce.number().int().positive(),
  })
  .strict();

export const listNotesQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),

    search: z.string().trim().max(255).optional(),

    category: z.string().trim().min(1).max(100).optional(),

    status: noteStatusSchema.optional(),
  })
  .strict();

export type CreateNoteRequest = z.infer<
  typeof createNoteRequestSchema
>;

export type UpdateNoteRequest = z.infer<
  typeof updateNoteRequestSchema
>;

export type ListNotesQuery = z.infer<
  typeof listNotesQuerySchema
>;
