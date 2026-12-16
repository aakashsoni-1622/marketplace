
import { randomUUID } from 'node:crypto';

import { TextChunkingService } from '../chunking/chunking.service.js';
import { EmbeddingService } from '../embeddings/embedding.service.js';

import type {
  RagIngestionPersistence,
  RagIngestionOutcome,
  RagIngestionResult,
  PersistableChunk,
} from './ingestion.types.js';

const LEASE_RENEWAL_INTERVAL_MS = 60_000;

export class RagIngestionService {
  constructor(
    private readonly persistence: RagIngestionPersistence,
    private readonly chunkingService: TextChunkingService,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async ingestNote(
    userId: number,
    noteId: number,
    expectedVersion: number,
  ): Promise<RagIngestionOutcome> {
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Invalid userId.');
    }

    if (!Number.isInteger(noteId) || noteId <= 0) {
      throw new Error('Invalid noteId.');
    }

    if (!Number.isInteger(expectedVersion) || expectedVersion <= 0) {
      throw new Error('Invalid expectedVersion.');
    }

    // 1. Fetch the note belonging to this user.
    const note = await this.persistence.findOwnedNote(
      userId,
      noteId,
    );

    if (!note) {
      return {
        status: 'SKIPPED',
        noteId,
        reason: 'NOTE_NOT_FOUND',
      };
    }

    // 2. Reject outdated jobs.
    if (note.version !== expectedVersion) {
      return {
        status: 'SKIPPED',
        noteId,
        reason: 'STALE_VERSION',
      };
    }

    // 3. Avoid indexing an already-indexed version.
    if (note.indexedVersion === expectedVersion) {
      return {
        status: 'ALREADY_INDEXED',
        noteId,
        indexedVersion: expectedVersion,
      };
    }

    // 4. Generate one unique token for this processing attempt.
    const leaseToken = randomUUID();

    // 5. Claim the note.
    const processingStarted = await this.persistence.markProcessing(
      userId,
      noteId,
      expectedVersion,
      leaseToken,
    );

    if (!processingStarted) {
      return {
        status: 'SKIPPED',
        noteId,
        reason: 'ALREADY_PROCESSING',
      };
    }

    // 6. Start the lease heartbeat.
    let leaseLost = false;
    let heartbeatError: unknown = null;
    let renewalInProgress = false;

    const heartbeat = setInterval(async () => {
      if (
        leaseLost ||
        heartbeatError ||
        renewalInProgress
      ) {
        return;
      }

      renewalInProgress = true;

      try {
        const renewed =
          await this.persistence.renewProcessingLease(
            userId,
            noteId,
            expectedVersion,
            leaseToken,
          );

        if (!renewed) {
          leaseLost = true;

          console.warn('RAG ingestion lease lost', {
            noteId,
            userId,
            expectedVersion,
          });
        }
      } catch (error) {
        heartbeatError = error;

        console.error(
          'Failed to renew RAG ingestion lease:',
          error,
        );
      } finally {
        renewalInProgress = false;
      }
    }, LEASE_RENEWAL_INTERVAL_MS);

    // Avoid keeping Node.js alive solely for this timer.
    heartbeat.unref();

    try {
      // 7. Chunk the note.
      const chunkingResult = this.chunkingService.chunk(
        note.content,
      );

      let persistableChunks: PersistableChunk[] = [];
      let totalTokens = 0;
      let model: string | null = null;

      // 8. Generate embeddings.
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
            const embedded = embeddingResult.embeddings[index];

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

      // 9. Do not commit if ownership has been lost.
      if (leaseLost) {
        return {
          status: 'SKIPPED',
          noteId,
          reason: 'OWNERSHIP_LOST',
        };
      }

      // A renewal database error should trigger a BullMQ retry.
      if (heartbeatError) {
        throw heartbeatError;
      }

      // 10. Commit only if version and ownership still match.
      const committed = await this.persistence.commitIndexing({
        noteId,
        userId,
        expectedVersion,
        leaseToken,
        chunks: persistableChunks,
      });

      if (!committed) {
        return {
          status: 'SKIPPED',
          noteId,
          reason: 'OWNERSHIP_LOST',
        };
      }

      const result: RagIngestionResult = {
        noteId,
        indexedVersion: expectedVersion,
        totalChunks: persistableChunks.length,
        totalTokens,
        model,
      };

      return {
        status: 'COMPLETED',
        result,
      };
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unknown indexing error.';

      // Only the current lease owner can mark the note failed.
      try {
        await this.persistence.markFailed(
          userId,
          noteId,
          expectedVersion,
          leaseToken,
          message,
        );
      } catch (statusError) {
        console.error(
          'Failed to update note indexing status:',
          statusError,
        );
      }

      // Propagate the error so BullMQ can retry.
      throw error;
    } finally {
      // 11. Always stop the heartbeat.
      clearInterval(heartbeat);
    }
  }
}
