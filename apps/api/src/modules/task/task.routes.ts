
import { Router } from 'express';

import { requireCsrf } from '../../middleware/csrf.js';
import { requireSession } from '../../middleware/require-session.js';
import { validate } from '../../middleware/validate.js';

import {
  create,
  list,
  getById,
  update,
  remove,
} from './task.controller.js';

import {
  createTaskRequestSchema,
  updateTaskRequestSchema,
  taskIdParamsSchema,
  listTasksQuerySchema,
} from './task.schemas.js';

export const taskRouter = Router();

// All task endpoints require authentication.
taskRouter.use(requireSession);

// Create task
taskRouter.post(
  '/',
  requireCsrf,
  validate({ body: createTaskRequestSchema }),
  create,
);

// Get all tasks
taskRouter.get(
  '/',
  validate({ query: listTasksQuerySchema }),
  list,
);

// Get task by ID
taskRouter.get(
  '/:taskId',
  validate({ params: taskIdParamsSchema }),
  getById,
);

// Update task
taskRouter.patch(
  '/:taskId',
  requireCsrf,
  validate({
    params: taskIdParamsSchema,
    body: updateTaskRequestSchema,
  }),
  update,
);

// Soft delete task
taskRouter.delete(
  '/:taskId',
  requireCsrf,
  validate({ params: taskIdParamsSchema }),
  remove,
);
