
import { z } from 'zod';

// --------------------------------------------------
// Enums
// --------------------------------------------------

export const reminderModeSchema = z.enum([
  'ONCE',
  'RECURRING',
]);

export const reminderStatusSchema = z.enum([
  'ACTIVE',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
]);

// --------------------------------------------------
// Common validation
// --------------------------------------------------

const dateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const timezoneSchema = z
  .string()
  .trim()
  .min(1, 'Timezone is required')
  .max(100, 'Timezone is too long')
  .refine(
    (value) => {
      try {
        Intl.DateTimeFormat('en-US', {
          timeZone: value,
        });

        return true;
      } catch {
        return false;
      }
    },
    {
      message: 'Invalid IANA timezone',
    },
  );

const recurrenceRuleSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .nullable()
  .optional();

// --------------------------------------------------
// Create reminder
// --------------------------------------------------

export const createReminderRequestSchema = z
  .object({
    noteId: z.number().int().positive().nullable().optional(),

    taskId: z.number().int().positive().nullable().optional(),

    title: z
      .string()
      .trim()
      .min(1, 'Reminder title is required')
      .max(255),

    description: z
      .string()
      .trim()
      .max(10000)
      .nullable()
      .optional(),

    mode: reminderModeSchema,

    scheduledAt: dateTimeSchema.nullable().optional(),

    recurrenceRule: recurrenceRuleSchema,

    timezone: timezoneSchema.default('UTC'),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.mode === 'ONCE') {
      if (!data.scheduledAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledAt'],
          message: 'scheduledAt is required for one-time reminders',
        });
      }

      if (data.recurrenceRule) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['recurrenceRule'],
          message: 'recurrenceRule is not allowed for one-time reminders',
        });
      }
    }

    if (data.mode === 'RECURRING') {
      if (!data.recurrenceRule) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['recurrenceRule'],
          message: 'recurrenceRule is required for recurring reminders',
        });
      }
    }
  });

// --------------------------------------------------
// Update reminder
// --------------------------------------------------

export const updateReminderRequestSchema = z
  .object({
    noteId: z.number().int().positive().nullable().optional(),

    taskId: z.number().int().positive().nullable().optional(),

    title: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .optional(),

    description: z
      .string()
      .trim()
      .max(10000)
      .nullable()
      .optional(),

    mode: reminderModeSchema.optional(),

    status: reminderStatusSchema.optional(),

    scheduledAt: dateTimeSchema.nullable().optional(),

    recurrenceRule: recurrenceRuleSchema,

    timezone: timezoneSchema.optional(),

    expectedVersion: z.number().int().positive(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasChanges = Object.keys(data).some(
      (key) => key !== 'expectedVersion',
    );

    if (!hasChanges) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'At least one field must be provided for update',
      });
    }

    if (data.mode === 'ONCE' && data.recurrenceRule) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recurrenceRule'],
        message: 'One-time reminders cannot have recurrence rules',
      });
    }

    if (data.mode === 'RECURRING' && data.recurrenceRule === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recurrenceRule'],
        message: 'Recurring reminders require a recurrence rule',
      });
    }
  });

// --------------------------------------------------
// List reminders
// --------------------------------------------------

export const listRemindersQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),

    limit: z.coerce.number().int().positive().max(100).default(20),

    search: z.string().trim().max(255).optional(),

    status: reminderStatusSchema.optional(),

    mode: reminderModeSchema.optional(),

    noteId: z.coerce.number().int().positive().optional(),

    taskId: z.coerce.number().int().positive().optional(),
  })
  .strict();

// --------------------------------------------------
// Reminder ID params
// --------------------------------------------------

export const reminderIdParamsSchema = z
  .object({
    reminderId: z.coerce.number().int().positive(),
  })
  .strict();

// --------------------------------------------------
// Pause / Resume reminder
// --------------------------------------------------

export const reminderStatusRequestSchema = z
  .object({
    expectedVersion: z.number().int().positive(),
  })
  .strict();

// --------------------------------------------------
// Types
// --------------------------------------------------

export type CreateReminderRequest = z.infer<
  typeof createReminderRequestSchema
>;

export type UpdateReminderRequest = z.infer<
  typeof updateReminderRequestSchema
>;

export type ListRemindersQuery = z.infer<
  typeof listRemindersQuerySchema
>;

export type ReminderIdParams = z.infer<
  typeof reminderIdParamsSchema
>;

export type ReminderStatusRequest = z.infer<
  typeof reminderStatusRequestSchema
>;
