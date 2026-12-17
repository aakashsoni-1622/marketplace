import type { IntentClassificationService } from '../../intent/intent-classification.service.js';

export const createClassifyIntentNode = (
  intentClassificationService: IntentClassificationService,
) => {
  return async (state: {
    message: string;
  }) => {
    const classified = await intentClassificationService.classify(
      state.message,
    );

    return {
      intent: classified.intent,
      intentModel: classified.model,
    };
  };
};