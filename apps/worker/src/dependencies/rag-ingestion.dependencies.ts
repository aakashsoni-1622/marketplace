import {
  aiProvider,
  EmbeddingService,
  TextChunkingService,
  RagIngestionService,
} from '@marketplace/ai';
import { noteRagIndexRepository } from '../config/database.js';

const embeddingService = new EmbeddingService(aiProvider);

const chunkingService = new TextChunkingService();

export const ragIngestionService = new RagIngestionService(
  noteRagIndexRepository,
  chunkingService,
  embeddingService,
);