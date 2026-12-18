
import { z } from 'zod';

export const createNoteInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(200),

  content: z
    .string()
    .trim()
    .min(1)
    .max(20000),

  tags: z
    .array(
      z.string().trim().min(1).max(50),
    )
    .max(10)
    .default([]),
});

export type CreateNoteInput = z.infer<
  typeof createNoteInputSchema
>;

export interface CreateNoteToolDependencies {
  userId: number;

  createNote: (input: {
    userId: number;
    title: string;
    content: string;
    tags: string[];
  }) => Promise<{
    noteId: number;
    title: string;
    content: string;
    createdAt: Date;
  }>;
}

export const createCreateNoteTool = (
  dependencies: CreateNoteToolDependencies,
) => {
  const { userId, createNote } = dependencies;

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId for create_note tool');
  }

  return {
    name: 'create_note',

    description:
      'Create a new note for the authenticated user. Use this when the user explicitly asks to save, remember, or store information as a note.',

    inputSchema: createNoteInputSchema,

    parameters: {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Note title.' },
    content: { type: 'string', description: 'Note content.' },
    tags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Optional note tags.',
    },
  },
  required: ['title', 'content'],
  additionalProperties: false,
},

    async execute(rawInput: unknown) {
      const input = createNoteInputSchema.parse(rawInput);

      const note = await createNote({
        userId,
        title: input.title,
        content: input.content,
        tags: input.tags,
      });

      return {
        success: true,
        note: {
          noteId: note.noteId,
          title: note.title,
          content: note.content,
          createdAt: note.createdAt,
        },
      };
    },
  };
};
