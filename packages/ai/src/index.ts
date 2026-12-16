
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

export { TextChunkingService } from './rag/chunking/chunking.service.js';

export type {
  TextChunk,
  ChunkingOptions,
  ChunkingResult,
} from './rag/chunking/chunking.types.js';

export { EmbeddingService } from './rag/embeddings/embedding.service.js';

export { RagIngestionService } from './rag/ingestion/ingestion.service.js';

export type {
  IndexableNote,
  PersistableChunk,
  CommitIndexingInput,
  RagIngestionPersistence,
  RagIngestionResult,
} from './rag/ingestion/ingestion.types.js';

export { RetrievalService } from './rag/retrieval/retrieval.service.js';

export type {
  RetrievedChunk,
  VectorSearchOptions,
  VectorSearchRepository,
  RetrievalOptions,
  RetrievalResult,
} from './rag/retrieval/retrieval.types.js';

export { HybridRetrievalService } from './rag/retrieval/hybrid-retrieval.service.js';

export { RagAnswerService } from './rag/answer/rag-answer.service.js';

export type {
  RagAnswerOptions,
  RagAnswerResult,
  RagCitation,
} from './rag/answer/rag-answer.service.js';