
import { z } from 'zod';

export const extractedNoteSchema = z.object({
  title: z.string(),
  content: z.string(),
  category: z.string().nullable(),
});

export const extractedTaskSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  priority: z.enum([
    'LOW',
    'MEDIUM',
    'HIGH',
    'URGENT',
  ]),
  dueAt: z.string().datetime({ offset: true }).nullable(),
});

export const extractedReminderSchema = z.object({
  title: z.string(),
  description: z.string().nullable(),
  scheduledAt: z.string().datetime({ offset: true }).nullable(),
  timezone: z.string().nullable(),
  recurrenceRule: z.string().nullable(),
});

export const captureExtractionSchema = z.object({
  notes: z.array(extractedNoteSchema),
  tasks: z.array(extractedTaskSchema),
  reminders: z.array(extractedReminderSchema),

  requiresClarification: z.boolean(),
  clarificationQuestions: z.array(z.string()),

  summary: z.string(),
});

export type ExtractedNote = z.infer<typeof extractedNoteSchema>;
export type ExtractedTask = z.infer<typeof extractedTaskSchema>;
export type ExtractedReminder = z.infer<typeof extractedReminderSchema>;

export type CaptureExtraction = z.infer<
  typeof captureExtractionSchema
>;
