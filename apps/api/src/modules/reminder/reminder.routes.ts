
import { Router } from 'express';

import {
  createReminderHandler,
  deleteReminderHandler,
  getReminderHandler,
  listRemindersHandler,
  pauseReminderHandler,
  resumeReminderHandler,
  updateReminderHandler,
} from './reminder.controller.js';

import {
  createReminderRequestSchema,
  listRemindersQuerySchema,
  reminderIdParamsSchema,
  reminderStatusRequestSchema,
  updateReminderRequestSchema,
} from './reminder.schemas.js';

import { requireSession } from '../../middleware/require-session.js';
import { validate } from '../../middleware/validate.js';
import { requireCsrf } from '../../middleware/csrf.js';

export const reminderRouter = Router();

// All reminder routes require authentication.
reminderRouter.use(requireSession);

// Create reminder
reminderRouter.post(
  '/',
  requireCsrf,
  validate({
    body: createReminderRequestSchema,
  }),
  createReminderHandler,
);

// List reminders
reminderRouter.get(
  '/',
  validate({
    query: listRemindersQuerySchema,
  }),
  listRemindersHandler,
);

// Get reminder
reminderRouter.get(
  '/:reminderId',
  validate({
    params: reminderIdParamsSchema,
  }),
  getReminderHandler,
);

// Pause reminder
reminderRouter.post(
  '/:reminderId/pause',
  requireCsrf,
  validate({
    params: reminderIdParamsSchema,
    body: reminderStatusRequestSchema,
  }),
  pauseReminderHandler,
);

// Resume reminder
reminderRouter.post(
  '/:reminderId/resume',
  requireCsrf,
  validate({
    params: reminderIdParamsSchema,
    body: reminderStatusRequestSchema,
  }),
  resumeReminderHandler,
);

// Update reminder
reminderRouter.patch(
  '/:reminderId',
  requireCsrf,
  validate({
    params: reminderIdParamsSchema,
    body: updateReminderRequestSchema,
  }),
  updateReminderHandler,
);

// Delete reminder
reminderRouter.delete(
  '/:reminderId',
  requireCsrf,
  validate({
    params: reminderIdParamsSchema,
  }),
  deleteReminderHandler,
);
