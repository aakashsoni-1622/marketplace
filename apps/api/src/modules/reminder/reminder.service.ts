import {
  noteRepository,
  reminderRepository,
  taskRepository,
} from '../../config/database.js';

import { Errors } from '../../shared/errors.js';

import type {
  CreateReminderRequest,
  ListRemindersQuery,
  UpdateReminderRequest,
} from './reminder.schemas.js';
import { ReminderRecord } from '../../../../../packages/database/src/repositories/reminder.repository.js';
import { ReminderMode, ReminderStatus } from '../../../../../packages/database/src/generated/prisma/client.js';



// --------------------------------------------------
// Helpers
// --------------------------------------------------

const validateReminderSchedule = (
  mode: ReminderMode,
  scheduledAt: Date | null | undefined,
  recurrenceRule: string | null | undefined,
): void => {
  if (!scheduledAt) {
    throw Errors.badRequest(
      'scheduledAt is required for reminders',
    );
  }

  if (mode === ReminderMode.ONCE && recurrenceRule) {
    throw Errors.badRequest(
      'One-time reminders cannot have a recurrence rule',
    );
  }

  if (
    mode === ReminderMode.RECURRING &&
    !recurrenceRule
  ) {
    throw Errors.badRequest(
      'Recurring reminders require a recurrence rule',
    );
  }
};

const validateNoteOwnership = async (
  userId: number,
  noteId?: number | null,
): Promise<void> => {
  if (noteId == null) return;

  const note = await noteRepository.findById(userId, noteId);

  if (!note) {
    throw Errors.notFound('Note not found');
  }
};

const validateTaskOwnership = async (
  userId: number,
  taskId?: number | null,
): Promise<void> => {
  if (taskId == null) return;

  const task = await taskRepository.findById(userId, taskId);

  if (!task) {
    throw Errors.notFound('Task not found');
  }
};

// --------------------------------------------------
// Create reminder
// --------------------------------------------------

export const createReminder = async (
  userId: number,
  input: CreateReminderRequest,
): Promise<ReminderRecord> => {
  validateReminderSchedule(
    input.mode,
    input.scheduledAt,
    input.recurrenceRule,
  );

  await validateNoteOwnership(userId, input.noteId);
  await validateTaskOwnership(userId, input.taskId);

  return reminderRepository.create({
    userId,
    noteId: input.noteId,
    taskId: input.taskId,
    title: input.title,
    description: input.description,
    mode: input.mode,
    scheduledAt: input.scheduledAt,
    recurrenceRule: input.recurrenceRule,
    timezone: input.timezone,

    // The initial scheduled time is the first occurrence.
    nextOccurrenceAt: input.scheduledAt,
  });
};

// --------------------------------------------------
// Get reminder
// --------------------------------------------------

export const getReminder = async (
  userId: number,
  reminderId: number,
): Promise<ReminderRecord> => {
  const reminder = await reminderRepository.findById(
    userId,
    reminderId,
  );

  if (!reminder) {
    throw Errors.notFound('Reminder not found');
  }

  return reminder;
};

// --------------------------------------------------
// List reminders
// --------------------------------------------------

export const getReminders = async (
  userId: number,
  query: ListRemindersQuery,
) => {
  return reminderRepository.list({
    userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    status: query.status,
    mode: query.mode,
    noteId: query.noteId,
    taskId: query.taskId,
  });
};

// --------------------------------------------------
// Update reminder
// --------------------------------------------------

export const updateReminder = async (
  userId: number,
  reminderId: number,
  input: UpdateReminderRequest,
): Promise<ReminderRecord> => {
  const existing = await getReminder(userId, reminderId);

  if (
    existing.status === ReminderStatus.COMPLETED ||
    existing.status === ReminderStatus.CANCELLED
  ) {
    throw Errors.conflict(
      'Completed or cancelled reminders cannot be updated',
    );
  }

  await validateNoteOwnership(userId, input.noteId);
  await validateTaskOwnership(userId, input.taskId);

  const nextMode = input.mode ?? existing.mode;

  const nextScheduledAt =
    input.scheduledAt !== undefined
      ? input.scheduledAt
      : existing.scheduledAt;

  const nextRecurrenceRule =
    input.recurrenceRule !== undefined
      ? input.recurrenceRule
      : existing.recurrenceRule;

  validateReminderSchedule(
    nextMode,
    nextScheduledAt,
    nextRecurrenceRule,
  );

  // Status transitions are handled only by pause/resume.
  if (input.status !== undefined) {
    throw Errors.badRequest(
      'Use the pause or resume endpoint to change reminder status',
    );
  }

  const nextOccurrenceAt =
    input.scheduledAt !== undefined ||
    input.mode !== undefined ||
    input.recurrenceRule !== undefined
      ? nextScheduledAt
      : existing.nextOccurrenceAt;

  const updated = await reminderRepository.update(
    userId,
    reminderId,
    {
      noteId: input.noteId,
      taskId: input.taskId,
      title: input.title,
      description: input.description,
      mode: input.mode,
      scheduledAt: input.scheduledAt,
      recurrenceRule: input.recurrenceRule,
      timezone: input.timezone,
      nextOccurrenceAt,
      expectedVersion: input.expectedVersion,
    },
  );
  
  if (!updated) {
    const current = await reminderRepository.findById(
      userId,
      reminderId,
    );
    
    if (!current) {
      throw Errors.notFound('Reminder not found');
    }

    throw Errors.conflict(
      'Reminder was modified by another request. Please refresh and try again.',
    );
  }

  return updated;
};

// --------------------------------------------------
// Pause reminder
// --------------------------------------------------

export const pauseReminder = async (
  userId: number,
  reminderId: number,
  expectedVersion: number,
): Promise<ReminderRecord> => {
  const existing = await getReminder(userId, reminderId);

  if (existing.status !== ReminderStatus.ACTIVE) {
    throw Errors.conflict(
      'Only active reminders can be paused',
    );
  }

  const updated = await reminderRepository.update(
    userId,
    reminderId,
    {
      status: ReminderStatus.PAUSED,
      expectedVersion,
    },
  );

  if (!updated) {
    throw Errors.conflict(
      'Reminder was modified by another request. Please refresh and try again.',
    );
  }

  return updated;
};

// --------------------------------------------------
// Resume reminder
// --------------------------------------------------

export const resumeReminder = async (
  userId: number,
  reminderId: number,
  expectedVersion: number,
): Promise<ReminderRecord> => {
  const existing = await getReminder(userId, reminderId);
  
  if (existing.status !== ReminderStatus.PAUSED) {
    throw Errors.conflict(
      'Only paused reminders can be resumed',
    );
  }

  const updated = await reminderRepository.update(
    userId,
    reminderId,
    {
      status: ReminderStatus.ACTIVE,
      expectedVersion,
    },
  );

  if (!updated) {
    throw Errors.conflict(
      'Reminder was modified by another request. Please refresh and try again.',
    );
  }

  return updated;
};

// --------------------------------------------------
// Delete reminder
// --------------------------------------------------

export const deleteReminder = async (
  userId: number,
  reminderId: number,
): Promise<void> => {
  const deleted = await reminderRepository.softDelete(
    userId,
    reminderId,
  );

  if (!deleted) {
    throw Errors.notFound('Reminder not found');
  }
};
