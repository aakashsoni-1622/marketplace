
import {
  noteRepository,
  taskRepository,
} from '../../config/database.js';

import { Errors } from '../../shared/errors.js';

import type {
  CreateTaskRequest,
  UpdateTaskRequest,
  ListTasksQuery,
} from './task.schemas.js';

async function validateNoteOwnership(
  userId: number,
  noteId: number | null | undefined,
): Promise<void> {
  if (noteId == null) {
    return;
  }

  const note = await noteRepository.findById(userId, noteId);

  if (!note) {
    throw Errors.notFound('Note not found');
  }
}

export async function createTask(
  userId: number,
  input: CreateTaskRequest,
) {
  await validateNoteOwnership(userId, input.noteId);

  return taskRepository.create({
    userId,
    noteId: input.noteId,
    title: input.title,
    description: input.description,
    priority: input.priority,
    dueAt: input.dueAt,
  });
}

export async function getTask(
  userId: number,
  taskId: number,
) {
  const task = await taskRepository.findById(userId, taskId);

  if (!task) {
    throw Errors.notFound('Task not found');
  }

  return task;
}

export async function getTasks(
  userId: number,
  query: ListTasksQuery,
) {
  return taskRepository.list({
    userId,
    page: Number(query.page),
    limit: Number(query.limit),
    search: query.search,
    status: query.status,
    priority: query.priority,
    noteId: query.noteId,
  });
}

export async function updateTask(
  userId: number,
  taskId: number,
  input: UpdateTaskRequest,
) {
  // Verify ownership of the new note association, if supplied.
  await validateNoteOwnership(userId, input.noteId);

  const task = await taskRepository.update(
    userId,
    taskId,
    input,
  );

  if (task) {
    return task;
  }

  // Distinguish a version conflict from a missing task.
  const existingTask = await taskRepository.findById(
    userId,
    taskId,
  );

  if (!existingTask) {
    throw Errors.notFound('Task not found');
  }

  throw Errors.conflict(
    'Task has been modified. Please refresh and try again.',
  );
}

export async function deleteTask(
  userId: number,
  taskId: number,
): Promise<void> {
  const deleted = await taskRepository.softDelete(
    userId,
    taskId,
  );

  if (!deleted) {
    throw Errors.notFound('Task not found');
  }
}
