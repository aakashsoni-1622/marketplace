
import { z } from 'zod';

export const createTaskInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(200),

  description: z
    .string()
    .trim()
    .max(5000)
    .nullable()
    .default(null),

  dueDate: z
    .string()
    .datetime({ offset: true })
    .nullable()
    .default(null),
});

export type CreateTaskInput = z.infer<
  typeof createTaskInputSchema
>;

export interface CreateTaskToolDependencies {
  userId: number;

  createTask: (input: {
    userId: number;
    title: string;
    description: string | null;
    dueDate: Date | null;
  }) => Promise<{
    taskId: number;
    title: string;
    description: string | null;
    dueDate: Date | null;
    status: string;
    createdAt: Date;
  }>;
}

export const createCreateTaskTool = (
  dependencies: CreateTaskToolDependencies,
) => {
  const { userId, createTask } = dependencies;

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId for create_task tool');
  }

  return {
    name: 'create_task',

    description:
      'Create a task for the authenticated user. Use this when the user explicitly asks to create, add, or schedule a task. Do not invent a due date when the user has not provided one.',

    inputSchema: createTaskInputSchema,

    parameters: {
  type: 'object',
  properties: {
    title: { type: 'string' },
    description: {
      type: ['string', 'null'],
    },
    dueDate: {
      type: ['string', 'null'],
      description: 'ISO 8601 datetime with timezone offset, or null.',
    },
  },
  required: ['title', 'description', 'dueDate'],
  additionalProperties: false,
},

    async execute(rawInput: unknown) {
      const input = createTaskInputSchema.parse(rawInput);

      const task = await createTask({
        userId,
        title: input.title,
        description: input.description,
        dueDate: input.dueDate
          ? new Date(input.dueDate)
          : null,
      });

      return {
        success: true,
        task: {
          taskId: task.taskId,
          title: task.title,
          description: task.description,
          dueDate: task.dueDate,
          status: task.status,
          createdAt: task.createdAt,
        },
      };
    },
  };
};
