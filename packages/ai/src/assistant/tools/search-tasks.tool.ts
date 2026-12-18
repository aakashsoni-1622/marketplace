
import { z } from 'zod';

export const searchTasksInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2)
    .max(1000),

  status: z
    .enum(['TODO', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
    .optional(),

  limit: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(10),
});

export type SearchTasksInput = z.infer<
  typeof searchTasksInputSchema
>;

export interface SearchTasksToolDependencies {
  userId: number;

  searchTasks: (input: {
    userId: number;
    query: string;
    status?: SearchTasksInput['status'];
    limit: number;
  }) => Promise<
    Array<{
      taskId: number;
      title: string;
      description: string | null;
      status: string;
      dueDate: Date | null;
    }>
  >;
}

export const createSearchTasksTool = (
  dependencies: SearchTasksToolDependencies,
) => {
  const { userId, searchTasks } = dependencies;

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId for search_tasks tool');
  }

  return {
    name: 'search_tasks',

    description:
      'Search the authenticated user’s tasks by keyword and optional status. Use this when the user asks to find, list, or check their tasks.',

    inputSchema: searchTasksInputSchema,

    parameters: {
  type: 'object',
  properties: {
    query: { type: 'string', description: 'Task search query.' },
    status: {
      type: 'string',
      enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 20,
    },
  },
  required: ['query'],
  additionalProperties: false,
},

    async execute(rawInput: unknown) {
      const input = searchTasksInputSchema.parse(rawInput);

      const tasks = await searchTasks({
        userId,
        query: input.query,
        status: input.status,
        limit: input.limit,
      });

      return {
        totalResults: tasks.length,
        tasks: tasks.map((task) => ({
          taskId: task.taskId,
          title: task.title,
          description: task.description,
          status: task.status,
          dueDate: task.dueDate,
        })),
      };
    },
  };
};
