
import { z } from 'zod';

export const createReminderInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(200),

  description: z
    .string()
    .trim()
    .max(2000)
    .nullable()
    .default(null),

  remindAt: z
    .string()
    .datetime({ offset: true }),

  timezone: z
    .string()
    .min(1)
    .max(100),
});

export type CreateReminderInput = z.infer<
  typeof createReminderInputSchema
>;

export interface CreateReminderToolDependencies {
  userId: number;

  createReminder: (input: {
    userId: number;
    title: string;
    description: string | null;
    remindAt: Date;
    timezone: string;
  }) => Promise<{
    reminderId: number;
    title: string;
    description: string | null;
    remindAt: Date;
    status: string;
    createdAt: Date;
  }>;
}

export const createCreateReminderTool = (
  dependencies: CreateReminderToolDependencies,
) => {
  const { userId, createReminder } = dependencies;

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId for create_reminder tool');
  }

  return {
    name: 'create_reminder',

    description:
      'Create a reminder for the authenticated user. Use this when the user explicitly asks to be reminded about something. The reminder time must be an ISO 8601 datetime with timezone offset. Never invent a reminder time.',

    inputSchema: createReminderInputSchema,

    parameters: {
  type: 'object',
  properties: {
    title: { type: 'string' },
    description: { type: ['string', 'null'] },
    remindAt: {
      type: 'string',
      description: 'ISO 8601 datetime with timezone offset.',
    },
    timezone: { type: 'string' },
  },
  required: ['title', 'description', 'remindAt', 'timezone'],
  additionalProperties: false,
},

    async execute(rawInput: unknown) {
      const input = createReminderInputSchema.parse(rawInput);

      const reminder = await createReminder({
        userId,
        title: input.title,
        description: input.description,
        remindAt: new Date(input.remindAt),
        timezone: input.timezone,
      });

      return {
        success: true,
        reminder: {
          reminderId: reminder.reminderId,
          title: reminder.title,
          description: reminder.description,
          remindAt: reminder.remindAt,
          status: reminder.status,
          createdAt: reminder.createdAt,
        },
      };
    },
  };
};
