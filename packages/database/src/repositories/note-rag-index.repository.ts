
import type { PrismaClient } from '../generated/prisma/client.js';

import type {
  IndexableNote,
  CommitIndexingInput,
} from '@marketplace/ai';

export class NoteRagIndexRepository {
  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  async findOwnedNote(
    userId: number,
    noteId: number,
  ): Promise<IndexableNote | null> {
    const note = await this.prisma.note.findFirst({
      where: {
        noteId,
        userId,
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: {
        noteId: true,
        userId: true,
        title: true,
        content: true,
        version: true,
        status: true,
      },
    });

    return note;
  }

  async markProcessing(
    userId: number,
    noteId: number,
    expectedVersion: number,
  ): Promise<boolean> {
    const result = await this.prisma.note.updateMany({
      where: {
        noteId,
        userId,
        version: expectedVersion,
        status: 'ACTIVE',
        deletedAt: null,
      },
      data: {
        indexingStatus: 'PROCESSING',
        indexingError: null,
      },
    });

    return result.count === 1;
  }

  async commitIndexing(
    input: CommitIndexingInput,
  ): Promise<boolean> {
    class StaleVersionError extends Error {}

    try {
      await this.prisma.$transaction(async (tx) => {
        // Check ownership and ensure this is still the same version.
        const note = await tx.note.findFirst({
          where: {
            noteId: input.noteId,
            userId: input.userId,
            version: input.expectedVersion,
            status: 'ACTIVE',
            deletedAt: null,
          },
          select: {
            noteId: true,
          },
        });

        if (!note) {
          throw new StaleVersionError();
        }

        // Delete the previous indexed chunks.
        await tx.$executeRaw`
          DELETE FROM note_chunks
          WHERE note_id = ${input.noteId}
            AND user_id = ${input.userId}
        `;

        // Insert the newly generated chunks.
        for (const chunk of input.chunks) {
          if (
            chunk.embedding.length !== 1536 ||
            !chunk.embedding.every(Number.isFinite)
          ) {
            throw new Error('Invalid embedding vector.');
          }

          const vectorValue =
            `[${chunk.embedding.join(',')}]`;

          await tx.$executeRaw`
            INSERT INTO note_chunks (
              note_id,
              user_id,
              chunk_index,
              content,
              embedding,
              token_count
            )
            VALUES (
              ${input.noteId},
              ${input.userId},
              ${chunk.chunkIndex},
              ${chunk.content},
              ${vectorValue}::vector,
              ${chunk.tokenCount}
            )
          `;
        }

        // Mark the note indexed only if its version still matches.
        const updateResult = await tx.note.updateMany({
          where: {
            noteId: input.noteId,
            userId: input.userId,
            version: input.expectedVersion,
            status: 'ACTIVE',
            deletedAt: null,
          },
          data: {
            indexingStatus: 'COMPLETED',
            indexingError: null,
            indexedVersion: input.expectedVersion,
          },
        });

        if (updateResult.count !== 1) {
          throw new StaleVersionError();
        }
      });

      return true;
    } catch (error) {
      if (error instanceof StaleVersionError) {
        return false;
      }

      throw error;
    }
  }

  async markFailed(
    userId: number,
    noteId: number,
    expectedVersion: number,
    errorMessage: string,
  ): Promise<void> {
    await this.prisma.note.updateMany({
      where: {
        noteId,
        userId,
        version: expectedVersion,
        indexingStatus: 'PROCESSING',
      },
      data: {
        indexingStatus: 'FAILED',
        indexingError: errorMessage.slice(0, 10000),
      },
    });
  }
}

export const createNoteRagIndexRepository = (
  prisma: PrismaClient,
): NoteRagIndexRepository => new NoteRagIndexRepository(prisma);