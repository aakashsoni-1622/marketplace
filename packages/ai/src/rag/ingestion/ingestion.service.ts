
import { TextChunkingService } from '../chunking/chunking.service.js';
import { EmbeddingService } from '../embeddings/embedding.service.js';

import type {
  RagIngestionPersistence,
  RagIngestionResult,
  PersistableChunk,
} from './ingestion.types.js';

export class RagIngestionService {
  constructor(
    private readonly persistence: RagIngestionPersistence,
    private readonly chunkingService: TextChunkingService,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async ingestNote(
    userId: number,
    noteId: number,
  ): Promise<RagIngestionResult> {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Invalid userId.');
    }

    if (!Number.isInteger(noteId) || noteId <= 0) {
      throw new Error('Invalid noteId.');
    }

    const note = await this.persistence.findOwnedNote(
      userId,
      noteId,
    );

    if (!note || note.status !== 'ACTIVE') {
      throw new Error('Note not found.');
    }

    const expectedVersion = note.version;

    const processingStarted =
      await this.persistence.markProcessing(
        userId,
        noteId,
        expectedVersion,
      );

    if (!processingStarted) {
      throw new Error(
        'Note changed before indexing could start. Please retry.',
      );
    }

    try {
      // Step 1: Split note content.
      const chunkingResult = this.chunkingService.chunk(
        note.content,
      );

      // Step 2: Generate embeddings.
      let persistableChunks: PersistableChunk[] = [];
      let totalTokens = 0;
      let model: string | null = null;

      if (chunkingResult.chunks.length > 0) {
        const embeddingResult =
          await this.embeddingService.embedTexts(
            chunkingResult.chunks.map(
              (chunk) => chunk.content,
            ),
          );

        if (
          embeddingResult.embeddings.length !==
          chunkingResult.chunks.length
        ) {
          throw new Error(
            'Embedding count does not match chunk count.',
          );
        }

        persistableChunks = chunkingResult.chunks.map(
          (chunk, index) => {
            const embedded =
              embeddingResult.embeddings[index];

            if (!embedded || embedded.index !== index) {
              throw new Error(
                `Embedding order mismatch at index ${index}.`,
              );
            }

            return {
              chunkIndex: chunk.chunkIndex,
              content: chunk.content,
              embedding: embedded.embedding,
              tokenCount: embedded.tokenCount,
            };
          },
        );

        totalTokens = embeddingResult.totalTokens;
        model = embeddingResult.model;
      }

      // Step 3: Atomically replace chunks and mark indexed.
      const committed = await this.persistence.commitIndexing({
        noteId,
        userId,
        expectedVersion,
        chunks: persistableChunks,
      });

      if (!committed) {
        throw new Error(
          'The note changed during indexing. The generated chunks were not saved.',
        );
      }

      return {
        noteId,
        indexedVersion: expectedVersion,
        totalChunks: persistableChunks.length,
        totalTokens,
        model,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unknown indexing error.';

      // Never let a failed older job overwrite a newer note version.
      try {
        await this.persistence.markFailed(
          userId,
          noteId,
          expectedVersion,
          message,
        );
      } catch (statusError) {
        // Preserve the original ingestion error.
        console.error(
          'Failed to update note indexing status:',
          statusError,
        );
      }

      throw error;
    }
  }
}
