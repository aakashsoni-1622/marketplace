import { RagAnswerOptions } from "../../../rag/answer/answer.types.js";

export const createQuestionNode = (
  answerQuestion: (input: RagAnswerOptions) => Promise<unknown>,
) => {
  return async (state: {
    userId: number;
    message: string;
    limit?: number;
  }) => {
    const answer = await answerQuestion({
      userId: state.userId,
      question: state.message,
      limit: state.limit,
    });

    return {
      result: {
        type: 'QUESTION' as const,
        data: answer,
      },
    };
  };
};