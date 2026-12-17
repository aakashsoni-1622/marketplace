import type { HybridRetrievalService } from '../retrieval/hybrid-retrieval.service.js';
import type { AIProvider } from '../../providers/ai-provider.interface.js';

import { AnswerGenerationService } from './answer-generation.service.js';
import { CitationValidationService } from './citation-validation.service.js';

import type {
  RagAnswerOptions,
  RagAnswerResult,
  RagSource,
} from './answer.types.js';

export type {
  RagAnswerOptions,
  RagAnswerResult,
  RagCitation,
} from './answer.types.js';

export class RagAnswerService {
  private readonly answerGenerationService: AnswerGenerationService;
  private readonly citationValidationService: CitationValidationService;

  constructor(
    aiProvider: AIProvider,
    private readonly retrievalService: HybridRetrievalService,
  ) {
    this.answerGenerationService = new AnswerGenerationService(
      aiProvider,
    );

    this.citationValidationService = new CitationValidationService();
  }

  async answer(
    options: RagAnswerOptions,
  ): Promise<RagAnswerResult> {
    const question = options.question.trim();

    if (!Number.isInteger(options.userId) || options.userId <= 0) {
      throw new Error('Invalid userId');
    }

    if (!question) {
      throw new Error('Question cannot be empty');
    }

    if (question.length > 15000) {
      throw new Error('Question is too long');
    }

    const retrieval = await this.retrievalService.retrieve({
      userId: options.userId,
      query: question,
      limit: options.limit ?? 5,
    });

    const sources: RagSource[] = retrieval.results.map(
      (chunk, index) => ({
        sourceNumber: index + 1,
        chunk,
      }),
    );

    let generatedAnswer;

    if (sources.length === 0) {
      generatedAnswer = {
        answer: "I couldn't find relevant information in your saved notes.",
        citedSourceNumbers: [],
        insufficientContext: true,
        model: retrieval.model,
      };
    } else {
      generatedAnswer = await this.answerGenerationService.generate({
  question,
  sources,
  history: options.history ?? [],
});
    }

    return this.citationValidationService.validate({
      question,
      answer: generatedAnswer.answer,
      citedSourceNumbers: generatedAnswer.citedSourceNumbers,
      insufficientContext: generatedAnswer.insufficientContext,
      model: generatedAnswer.model,
      retrievedChunks: retrieval.totalResults,
      sources,
    });
  }
}