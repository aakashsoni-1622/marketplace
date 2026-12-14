
import { getAzureOpenAIConfig } from './providers/azure/azure-openai.config.js';
import { AzureOpenAIProvider } from './providers/azure/azure-openai.provider.js';

export const aiProvider = new AzureOpenAIProvider(
  getAzureOpenAIConfig(),
);

export type {
  AIProvider,
  ChatMessage,
  ChatCompletionOptions,
  ChatCompletionResult,
  EmbeddingResult,
} from './providers/ai-provider.interface.js';

export { CaptureExtractionService } from './extraction/extraction.service.js';

export {
  captureExtractionSchema,
} from './extraction/extraction.schemas.js';

export type {
  CaptureExtraction,
  ExtractedNote,
  ExtractedTask,
  ExtractedReminder,
} from './extraction/extraction.schemas.js';

export type {
  ExtractCaptureInput,
  ExtractCaptureResult,
} from './extraction/extraction.service.js';