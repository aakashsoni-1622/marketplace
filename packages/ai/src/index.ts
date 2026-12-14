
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
