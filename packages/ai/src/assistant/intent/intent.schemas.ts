import { z } from 'zod';

export const assistantIntentSchema = z.object({
  intent: z.enum([
    'QUESTION',
    'CAPTURE',
    'ACTION',
    'CLARIFICATION',
  ]),

  reason: z.string().min(1),

  clarificationQuestion: z.string().nullable(),
});

export type AssistantIntent = z.infer<
  typeof assistantIntentSchema
>;