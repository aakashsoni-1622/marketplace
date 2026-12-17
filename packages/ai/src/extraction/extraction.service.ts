
import type { AIProvider } from '../providers/ai-provider.interface.js';

import {
  captureExtractionSchema,
  type CaptureExtraction,
} from './extraction.schemas.js';
import { normalizeExtraction } from './normalize-extraction.js';
import { buildCaptureSystemPrompt } from './prompts/capture.prompt.js';

export interface ExtractCaptureInput {
  text: string;
  timezone: string;
  currentDateTime?: Date;
}

export interface ExtractCaptureResult {
  extraction: CaptureExtraction;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  } | null;
}

export class CaptureExtractionService {
  constructor(
    private readonly aiProvider: AIProvider,
  ) {}

  async extract(
    input: ExtractCaptureInput,
  ): Promise<ExtractCaptureResult> {
    if (typeof input.text !== 'string') {
      throw new Error('Capture text must be a string');
    }

    if (typeof input.timezone !== 'string') {
      throw new Error('Capture timezone must be a string');
    }

    const text = input.text.trim();

    if (!text) {
      throw new Error('Capture text cannot be empty');
    }

    if (text.length > 15000) {
      throw new Error(
        'Capture text cannot exceed 15000 characters',
      );
    }

    const timezone = input.timezone.trim();

    // Validate the timezone before sending it to the model.
    try {
      Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
      });
    } catch {
      throw new Error('Invalid IANA timezone');
    }

    const currentDateTime =
      input.currentDateTime ?? new Date();

    if (Number.isNaN(currentDateTime.getTime())) {
      throw new Error('Invalid current date and time');
    }

    const systemPrompt = buildCaptureSystemPrompt({
      currentDateTime: currentDateTime.toISOString(),
      timezone,
    });

    const result = await this.aiProvider.generateStructured({
      schema: captureExtractionSchema,
      schemaName: 'memomind_capture_extraction',

      temperature: 0.1,
      maxCompletionTokens: 2000,

      messages: [
        {
          role: 'system',
          content: systemPrompt,
        },
        {
          role: 'user',
          content: text,
        },
      ],
    });

    return {
      extraction: normalizeExtraction(result.data),
      model: result.model,
      usage: result.usage,
    };
  }
}
