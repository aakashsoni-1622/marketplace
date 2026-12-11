
import type { RequestHandler } from 'express';

import {
  createTask,
  getTask,
  getTasks,
  updateTask,
  deleteTask,
} from './task.service.js';

import type {
  CreateTaskRequest,
  UpdateTaskRequest,
  ListTasksQuery,
} from './task.schemas.js';

export const create: RequestHandler = async (req, res, next) => {
  try {
    const task = await createTask(
      req.auth!.userId,
      req.body as CreateTaskRequest,
    );

    res.status(201).json({
      task,
      message: 'Task created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (req, res, next) => {
  try {
    const result = await getTasks(
      req.auth!.userId,
      req.query as unknown as ListTasksQuery,
    );

    res.status(200).json({
      ...result,
      totalPages: Math.ceil(result.total / result.limit),
    });
  } catch (error) {
    next(error);
  }
};

export const getById: RequestHandler = async (req, res, next) => {
  try {
    const task = await getTask(
      req.auth!.userId,
      Number(req.params.taskId),
    );

    res.status(200).json({ task });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const task = await updateTask(
      req.auth!.userId,
      Number(req.params.taskId),
      req.body as UpdateTaskRequest,
    );

    res.status(200).json({
      task,
      message: 'Task updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    await deleteTask(
      req.auth!.userId,
      Number(req.params.taskId),
    );

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
