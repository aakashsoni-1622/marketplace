
import { z } from 'zod';

export const taskStatusSchema = z.enum([
  'TODO',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

export const taskPrioritySchema = z.enum([
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT',
]);

export const createTaskRequestSchema = z
  .object({
    noteId: z.number().int().positive().nullable().optional(),

    title: z.string().trim().min(1).max(255),

    description: z
      .string()
      .trim()
      .max(10_000)
      .nullable()
      .optional(),

    priority: taskPrioritySchema.optional(),

    dueAt: z
  .string()
  .datetime({ offset: true })
  .transform((value: string) => new Date(value))
  .nullable()
  .optional(),
  })
  .strict();

export const updateTaskRequestSchema = z
  .object({
    noteId: z.number().int().positive().nullable().optional(),

    title: z.string().trim().min(1).max(255).optional(),

    description: z
      .string()
      .trim()
      .max(10_000)
      .nullable()
      .optional(),

    status: taskStatusSchema.optional(),

    priority: taskPrioritySchema.optional(),

    dueAt: z
  .string()
  .datetime({ offset: true })
  .transform((value: string) => new Date(value))
  .nullable()
  .optional(),
    expectedVersion: z.number().int().positive(),
  })
  .strict()
  .refine(
    (data) =>
      Object.keys(data).some((key) => key !== 'expectedVersion'),
    {
      message: 'At least one field must be provided for update',
    },
  );

export const taskIdParamsSchema = z
  .object({
    taskId: z.coerce.number().int().positive(),
  })
  .strict();

export const listTasksQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),

    search: z.string().trim().max(255).optional(),

    status: taskStatusSchema.optional(),

    priority: taskPrioritySchema.optional(),

    noteId: z.coerce.number().int().positive().optional(),
  })
  .strict();

export type CreateTaskRequest = z.infer<
  typeof createTaskRequestSchema
>;

export type UpdateTaskRequest = z.infer<
  typeof updateTaskRequestSchema
>;

export type ListTasksQuery = z.infer<
  typeof listTasksQuerySchema
>;
