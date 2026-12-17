export const createClarificationNode = () => {
  return async (state: {
    intent: {
      reason: string;
      clarificationQuestion: string | null;
    } | null;
  }) => {
    if (!state.intent?.clarificationQuestion) {
      throw new Error('Missing clarification question');
    }

    return {
      result: {
        type: 'CLARIFICATION' as const,
        question: state.intent.clarificationQuestion,
        reason: state.intent.reason,
      },
    };
  };
};