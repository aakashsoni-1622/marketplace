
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
        indexedVersion: true,
        status: true,
      },
    });

    return note;
  }

  async markProcessing(
  userId: number,
  noteId: number,
  expectedVersion: number,
  leaseToken: string,
): Promise<boolean> {
  const now = new Date();
  const staleBefore = new Date(now.getTime() - 5 * 60 * 1000);

  const result = await this.prisma.note.updateMany({
    where: {
      noteId,
      userId,
      version: expectedVersion,
      status: 'ACTIVE',
      deletedAt: null,
      OR: [
        { indexingStatus: { not: 'PROCESSING' } },
        { indexingStartedAt: null },
        { indexingStartedAt: { lt: staleBefore } },
      ],
    },
    data: {
      indexingStatus: 'PROCESSING',
      indexingStartedAt: now,
      indexingLeaseToken: leaseToken,
      indexingError: null,
    },
  });

  return result.count === 1;
}

 async commitIndexing(
  input: CommitIndexingInput,
): Promise<boolean> {
  class StaleOwnershipError extends Error {}

  try {
    await this.prisma.$transaction(async (tx) => {
      // 1. Lock the note row and read its current ownership information.
      const rows = await tx.$queryRaw<
        Array<{
          version: number;
          status: string;
          indexingStatus: string;
          indexingLeaseToken: string | null;
        }>
      >`
        SELECT
          version,
          status,
          indexing_status AS "indexingStatus",
          indexing_lease_token AS "indexingLeaseToken"
        FROM notes
        WHERE note_id = ${input.noteId}
          AND user_id = ${input.userId}
          AND deleted_at IS NULL
        FOR UPDATE
      `;

      const note = rows[0];

      // 2. Verify that this worker still owns this exact note version.
      if (
        !note ||
        note.version !== input.expectedVersion ||
        note.status !== 'ACTIVE' ||
        note.indexingStatus !== 'PROCESSING' ||
        note.indexingLeaseToken !== input.leaseToken
      ) {
        throw new StaleOwnershipError(
          'The note version or processing ownership has changed.',
        );
      }

      // 3. Delete the old chunks only after ownership is verified.
      await tx.$executeRaw`
        DELETE FROM note_chunks
        WHERE note_id = ${input.noteId}
          AND user_id = ${input.userId}
      `;

      // 4. Insert the newly generated chunks.
      for (const chunk of input.chunks) {
        if (
          chunk.embedding.length !== 1536 ||
          !chunk.embedding.every(Number.isFinite)
        ) {
          throw new Error('Invalid embedding vector.');
        }

        const vectorValue = `[${chunk.embedding.join(',')}]`;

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

      // 5. Complete indexing and clear the ownership lease.
      const updateResult = await tx.note.updateMany({
        where: {
          noteId: input.noteId,
          userId: input.userId,
          version: input.expectedVersion,
          status: 'ACTIVE',
          deletedAt: null,
          indexingStatus: 'PROCESSING',
          indexingLeaseToken: input.leaseToken,
        },
        data: {
          indexingStatus: 'COMPLETED',
          indexingStartedAt: null,
          indexingLeaseToken: null,
          indexedVersion: input.expectedVersion,
          indexingError: null,
        },
      });

      if (updateResult.count !== 1) {
        throw new StaleOwnershipError(
          'Processing ownership was lost before indexing could complete.',
        );
      }
    });

    return true;
  } catch (error) {
    if (error instanceof StaleOwnershipError) {
      return false;
    }

    throw error;
  }
}

  async markFailed(
  userId: number,
  noteId: number,
  expectedVersion: number,
  leaseToken: string,
  error: string,
): Promise<void> {
  await this.prisma.note.updateMany({
    where: {
      noteId,
      userId,
      version: expectedVersion,
      indexingStatus: 'PROCESSING',
      indexingLeaseToken: leaseToken,
    },
    data: {
      indexingStatus: 'FAILED',
      indexingError: error.slice(0, 4000),
      indexingStartedAt: null,
      indexingLeaseToken: null,
    },
  });
}

  async renewProcessingLease(
  userId: number,
  noteId: number,
  expectedVersion: number,
  leaseToken: string,
): Promise<boolean> {
  const result = await this.prisma.note.updateMany({
    where: {
      noteId,
      userId,
      version: expectedVersion,
      status: 'ACTIVE',
      deletedAt: null,
      indexingStatus: 'PROCESSING',
      indexingLeaseToken: leaseToken,
    },
    data: {
      indexingStartedAt: new Date(),
    },
  });

  return result.count === 1;
}
}

export const createNoteRagIndexRepository = (
  prisma: PrismaClient,
): NoteRagIndexRepository => new NoteRagIndexRepository(prisma);
