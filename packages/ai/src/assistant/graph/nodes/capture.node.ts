import type { CaptureExtractionService } from '../../../extraction/extraction.service.js';

export const createCaptureNode = (
  captureExtractionService: CaptureExtractionService,
) => {
  return async (state: {
    message: string;
    timezone: string;
  }) => {
    if (typeof state.message !== 'string') {
      throw new Error('Capture message is missing from assistant state');
    }

    if (typeof state.timezone !== 'string') {
      throw new Error('Capture timezone is missing from assistant state');
    }

    const extracted = await captureExtractionService.extract({
      text: state.message,
      timezone: state.timezone,
    });

    return {
      result: {
        type: 'CAPTURE' as const,
        data: {
          extraction: extracted.extraction,
          metadata: {
            model: extracted.model,
            usage: extracted.usage,
          },
        },
      },
    };
  };
};
