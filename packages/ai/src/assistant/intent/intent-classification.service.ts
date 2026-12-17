import type { AIProvider } from '../../providers/ai-provider.interface.js';

import {
  assistantIntentSchema,
  type AssistantIntent,
} from './intent.schemas.js';

import { buildIntentPrompt } from './intent.prompt.js';

export class IntentClassificationService {
  constructor(
    private readonly aiProvider: AIProvider,
  ) {}

  async classify(message: string): Promise<{
    intent: AssistantIntent;
    model: string;
  }> {
    const normalizedMessage = message.trim();

    if (!normalizedMessage) {
      throw new Error('Message cannot be empty');
    }

    if (normalizedMessage.length > 15000) {
      throw new Error('Message is too long');
    }

    const generated = await this.aiProvider.generateStructured({
      messages: buildIntentPrompt(normalizedMessage),
      schema: assistantIntentSchema,
      schemaName: 'memo_mind_assistant_intent',
      temperature: 0,
      maxCompletionTokens: 300,
    });

    const intent = generated.data;

    if (
      intent.intent === 'CLARIFICATION' &&
      !intent.clarificationQuestion
    ) {
      throw new Error(
        'Classifier must provide a clarification question',
      );
    }

    return {
      intent,
      model: generated.model,
    };
  }
}