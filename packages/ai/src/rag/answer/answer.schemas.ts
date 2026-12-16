import { z } from 'zod';

export const ragAnswerSchema = z.object({
  answer: z.string().min(1),
  citedSourceNumbers: z.array(
    z.number().int().positive(),
  ),
  insufficientContext: z.boolean(),
});

export type RagAnswerOutput = z.infer<typeof ragAnswerSchema>;