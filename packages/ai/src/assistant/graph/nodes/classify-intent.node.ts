import type { ChatMessage } from '../../../providers/ai-provider.interface.js';
import type { IntentClassificationService } from '../../intent/intent-classification.service.js';

export const createClassifyIntentNode = (
  intentClassificationService: IntentClassificationService,
) => {
  return async (state: {
    message: string;
    history: ChatMessage[];
  }) => {
    const classified = await intentClassificationService.classify(
      state.message,
      state.history,
    );

    return {
      intent: classified.intent,
      intentModel: classified.model,
    };
  };
};