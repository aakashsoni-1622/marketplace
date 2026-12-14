
import {
  aiProvider,
  CaptureExtractionService,
} from '@marketplace/ai';

import type {
  CaptureRequest,
} from './assistant.schemas.js';

const captureExtractionService = new CaptureExtractionService(
  aiProvider,
);

export const previewCapture = async (
  input: CaptureRequest,
) => {
  const result = await captureExtractionService.extract({
    text: input.text,
    timezone: input.timezone,
  });

  return {
    extraction: result.extraction,
    metadata: {
      model: result.model,
      usage: result.usage,
    },
  };
};
