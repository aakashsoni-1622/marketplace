
import type { RequestHandler } from 'express';

import {
  createReminder,
  deleteReminder,
  getReminder,
  getReminders,
  pauseReminder,
  resumeReminder,
  updateReminder,
} from './reminder.service.js';

import type {
  CreateReminderRequest,
  ListRemindersQuery,
  ReminderIdParams,
  ReminderStatusRequest,
  UpdateReminderRequest,
} from './reminder.schemas.js';

// --------------------------------------------------
// Create
// --------------------------------------------------

export const createReminderHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const reminder = await createReminder(
      req.auth!.userId,
      req.body as CreateReminderRequest,
    );

    res.status(201).json({
      message: 'Reminder created successfully',
      data: reminder,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// List
// --------------------------------------------------

export const listRemindersHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const result = await getReminders(
      req.auth!.userId,
      res.locals.query as unknown as ListRemindersQuery,
    );

    res.status(200).json({
      message: 'Reminders fetched successfully',
      data: result.reminders,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Get by ID
// --------------------------------------------------

export const getReminderHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { reminderId } = res.locals.params as unknown as ReminderIdParams;

    const reminder = await getReminder(
      req.auth!.userId,
      reminderId,
    );

    res.status(200).json({
      message: 'Reminder fetched successfully',
      data: reminder,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Update
// --------------------------------------------------

export const updateReminderHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { reminderId } = res.locals.params as unknown as ReminderIdParams;

    const reminder = await updateReminder(
      req.auth!.userId,
      reminderId,
      req.body as UpdateReminderRequest,
    );

    res.status(200).json({
      message: 'Reminder updated successfully',
      data: reminder,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Pause
// --------------------------------------------------

export const pauseReminderHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { reminderId } = res.locals.params as unknown as ReminderIdParams;

    const { expectedVersion } =
      req.body as ReminderStatusRequest;

    const reminder = await pauseReminder(
      req.auth!.userId,
      reminderId,
      expectedVersion,
    );

    res.status(200).json({
      message: 'Reminder paused successfully',
      data: reminder,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Resume
// --------------------------------------------------

export const resumeReminderHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { reminderId } = res.locals.params as unknown as ReminderIdParams;

    const { expectedVersion } =
      req.body as ReminderStatusRequest;

    const reminder = await resumeReminder(
      req.auth!.userId,
      reminderId,
      expectedVersion,
    );

    res.status(200).json({
      message: 'Reminder resumed successfully',
      data: reminder,
    });
  } catch (error) {
    next(error);
  }
};

// --------------------------------------------------
// Delete
// --------------------------------------------------

export const deleteReminderHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { reminderId } = res.locals.params as unknown as ReminderIdParams;

    await deleteReminder(
      req.auth!.userId,
      reminderId,
    );

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
