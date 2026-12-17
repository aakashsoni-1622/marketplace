import type { AnswerGenerationService } from '../../answer/answer-generation.service.js';

import type { RagSource } from '../../answer/answer.types.js';

const NO_CONTEXT_ANSWER =
  "I couldn't find relevant information in your saved notes.";

export const createGenerateAnswerNode = (
  answerGenerationService: AnswerGenerationService,
) => {
  return async (state: {
    question: string;
    sources: RagSource[];
    retrievalModel: string;
  }) => {
    // Do not call the LLM when retrieval found no evidence.
    if (state.sources.length === 0) {
      return {
        generatedAnswer: {
          answer: NO_CONTEXT_ANSWER,
          citedSourceNumbers: [],
          insufficientContext: true,
          model: state.retrievalModel,
        },
      };
    }

    const generated = await answerGenerationService.generate({
      question: state.question,
      sources: state.sources,
    });

    return {
      generatedAnswer: generated,
    };
  };
};