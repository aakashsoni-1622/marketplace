
import {
  createSearchTasksTool,
  createCreateNoteTool,
  createCreateTaskTool,
  createCreateReminderTool,
  createSearchNotesTool
} from '@marketplace/ai';

import { hybridRetrievalService } from './assistant-dependencies.js';

import {
  taskRepository,
} from '../../config/database.js';

import {
  createNote,
} from '../notes/note.service.js';
import { createTask } from '../task/task.service.js';
import { ReminderMode } from '../../../../../packages/database/src/generated/prisma/client.js';
import { createReminder } from '../reminder/reminder.service.js';

export const createAssistantTools = (userId: number) => {
  const searchTasksTool = createSearchTasksTool({
    userId,

    searchTasks: async (input) => {
      const result = await taskRepository.list({
        userId: input.userId,
        page: 1,
        limit: input.limit,
        search: input.query,
        status: input.status,
      });

      return result.tasks.map((task) => ({
        taskId: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        dueDate: task.dueAt,
      }));
    },
  });

  const searchNotesTool = createSearchNotesTool({
  userId,
  retrievalService: hybridRetrievalService,
});

  const createNoteTool = createCreateNoteTool({
    userId,

    createNote: async (input) => {
      const note = await createNote(userId, {
        title: input.title,
        content: input.content,
        contentFormat: 'PLAIN_TEXT',
        category: null,
      });

      return {
        noteId: note.id,
        title: note.title,
        content: note.content,
        createdAt: note.createdAt,
      };
    },
  });


  const createTaskTool = createCreateTaskTool({
    userId,

    createTask: async (input) => {
      const task = await createTask(userId, {
        title: input.title,
        description: input.description ?? undefined,
        dueAt: input.dueDate,
        priority: 'MEDIUM',
      });

      return {
        taskId: task.id,
        title: task.title,
        description: task.description,
        dueDate: task.dueAt,
        status: task.status,
        createdAt: task.createdAt,
      };
    },
  });

  const createReminderTool = createCreateReminderTool({
  userId,

  createReminder: async (input) => {
    const reminder = await createReminder(userId, {
      title: input.title,
      description: input.description ?? null,
      mode: ReminderMode.ONCE,
      scheduledAt: input.remindAt,
      recurrenceRule: null,
      timezone: input.timezone,
      noteId: null,
      taskId: null,
    });

    if (!reminder.scheduledAt) {
      throw new Error(
        'Reminder was created without a scheduled date.',
      );
    }

    return {
      reminderId: reminder.id,
      title: reminder.title,
      description: reminder.description,
      remindAt: reminder.scheduledAt,
      status: reminder.status,
      createdAt: reminder.createdAt,
    };
  },
});


  return [
    searchNotesTool,
    searchTasksTool,
    createNoteTool,
    createTaskTool,
    createReminderTool
  ];
};
