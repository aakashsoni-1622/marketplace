import type { CitationValidationService } from '../../answer/citation-validation.service.js';

import type { RagSource } from '../../answer/answer.types.js';

export const createValidateCitationsNode = (
  citationValidationService: CitationValidationService,
) => {
  return async (state: {
    question: string;
    sources: RagSource[];
    retrievedChunks: number;
    generatedAnswer: {
      answer: string;
      citedSourceNumbers: number[];
      insufficientContext: boolean;
      model: string;
    };
  }) => {
    const result = citationValidationService.validate({
      question: state.question,
      answer: state.generatedAnswer.answer,
      citedSourceNumbers:
        state.generatedAnswer.citedSourceNumbers,
      insufficientContext:
        state.generatedAnswer.insufficientContext,
      model: state.generatedAnswer.model,
      retrievedChunks: state.retrievedChunks,
      sources: state.sources,
    });

    return {
      result,
    };
  };
};