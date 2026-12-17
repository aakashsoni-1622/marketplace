import type { AIProvider, ChatMessage } from '../../providers/ai-provider.interface.js';

import { ragAnswerSchema } from './answer.schemas.js';
import { buildRagAnswerPrompt } from './prompts/rag-answer.prompt.js';

import type { RagSource } from './answer.types.js';

export class AnswerGenerationService {
  constructor(
    private readonly aiProvider: AIProvider,
  ) {}

  async generate(input: {
  question: string;
  sources: RagSource[];
  history?: ChatMessage[];
}) {
    const messages = buildRagAnswerPrompt({
  question: input.question,
  history: input.history ?? [],
  sources: input.sources.map(({ sourceNumber, chunk }) => ({
    sourceNumber,
    title: chunk.noteTitle,
    content: chunk.content,
  })),
});

    const generated = await this.aiProvider.generateStructured({
      messages,
      schema: ragAnswerSchema,
      schemaName: 'memo_mind_rag_answer',
      temperature: 0.2,
      maxCompletionTokens: 1200,
    });

    return {
      answer: generated.data.answer,
      citedSourceNumbers: generated.data.citedSourceNumbers,
      insufficientContext: generated.data.insufficientContext,
      model: generated.model,
    };
  }
}