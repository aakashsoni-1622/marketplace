
import type { ChatMessage } from '../../../providers/ai-provider.interface.js';
import type { RagAnswerOptions } from '../../../rag/answer/answer.types.js';

export const createQuestionNode = (
  answerQuestion: (input: RagAnswerOptions) => Promise<unknown>,
) => {
  return async (state: {
    userId: number;
    message: string;
    limit?: number;
    history: ChatMessage[];
  }) => {
    const answer = await answerQuestion({
      userId: state.userId,
      question: state.message,
      limit: state.limit,
      history: state.history,
    });

    return {
      result: {
        type: 'QUESTION' as const,
        data: answer,
      },
    };
  };
};
