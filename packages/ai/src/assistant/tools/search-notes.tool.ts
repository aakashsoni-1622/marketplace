
import { z } from 'zod';
import { HybridRetrievalService } from '../../index.js';

export const searchNotesInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2, 'Search query must contain at least 2 characters')
    .max(1000, 'Search query cannot exceed 1000 characters'),

  limit: z
    .number()
    .int()
    .min(1)
    .max(10)
    .default(5),
});

export type SearchNotesInput = z.infer<
  typeof searchNotesInputSchema
>;

export interface SearchNotesToolDependencies {
  userId: number;
  retrievalService: HybridRetrievalService;
}

export const createSearchNotesTool = (
  dependencies: SearchNotesToolDependencies,
) => {
  const { userId, retrievalService } = dependencies;

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId for search_notes tool');
  }

  return {
    name: 'search_notes',

    description:
      'Search the authenticated user’s saved notes using semantic and keyword search. Use this tool when the user asks about information stored in their notes. Returns relevant note titles, content, and relevance scores.',

    inputSchema: searchNotesInputSchema,

    parameters: {
  type: 'object',
  properties: {
    query: {
      type: 'string',
      description: 'Keywords or question to search for in saved notes.',
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 10,
      description: 'Maximum number of results.',
    },
  },
  required: ['query'],
  additionalProperties: false,
},

    async execute(rawInput: unknown) {
      // Validate model-provided arguments.
      const input = searchNotesInputSchema.parse(rawInput);

      // Search only notes belonging to the authenticated user.
      const retrievalResult = await retrievalService.retrieve({
        userId,
        query: input.query,
        limit: input.limit,
      });

      return {
        query: retrievalResult.query,
        totalResults: retrievalResult.totalResults,

        results: retrievalResult.results.map((chunk) => ({
          noteId: chunk.noteId,
          title: chunk.noteTitle,
          content: chunk.content,
          relevanceScore: chunk.rrfScore,
        })),
      };
    },
  };
};
