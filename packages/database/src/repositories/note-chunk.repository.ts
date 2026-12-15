
import type { PrismaClient } from '../generated/prisma/client.js';

export interface NoteChunkRecord {
  chunkId: number;
  noteId: number;
  userId: number;
  chunkIndex: number;
  content: string;
  tokenCount: number | null;
  createdAt: Date;
}

export interface NoteChunkInput {
  chunkIndex: number;
  content: string;
  embedding: number[];
  tokenCount?: number | null;
}

export interface ReplaceNoteChunksInput {
  noteId: number;
  userId: number;
  chunks: NoteChunkInput[];
}

export interface NoteChunkRepository {
  replaceForNote(
    input: ReplaceNoteChunksInput,
  ): Promise<NoteChunkRecord[]>;

  findByNote(
    userId: number,
    noteId: number,
  ): Promise<NoteChunkRecord[]>;

  deleteForNote(
    userId: number,
    noteId: number,
  ): Promise<void>;
}

const EMBEDDING_DIMENSIONS = 1536;

class PrismaNoteChunkRepository implements NoteChunkRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async replaceForNote(
    input: ReplaceNoteChunksInput,
  ): Promise<NoteChunkRecord[]> {
    this.validateInput(input);

    return this.prisma.$transaction(async (tx) => {
      // Delete existing chunks belonging to this user and note.
      await tx.$executeRaw`
        DELETE FROM note_chunks
        WHERE note_id = ${input.noteId}
          AND user_id = ${input.userId}
      `;

      const records: NoteChunkRecord[] = [];

      for (const chunk of input.chunks) {
        const vectorValue = `[${chunk.embedding.join(',')}]`;

        const rows = await tx.$queryRaw<NoteChunkRecord[]>`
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
            ${chunk.tokenCount ?? null}
          )
          RETURNING
            chunk_id AS "chunkId",
            note_id AS "noteId",
            user_id AS "userId",
            chunk_index AS "chunkIndex",
            content,
            token_count AS "tokenCount",
            created_at AS "createdAt"
        `;

        records.push(...rows);
      }

      return records;
    });
  }

  async findByNote(
    userId: number,
    noteId: number,
  ): Promise<NoteChunkRecord[]> {
    return this.prisma.$queryRaw<NoteChunkRecord[]>`
      SELECT
        chunk_id AS "chunkId",
        note_id AS "noteId",
        user_id AS "userId",
        chunk_index AS "chunkIndex",
        content,
        token_count AS "tokenCount",
        created_at AS "createdAt"
      FROM note_chunks
      WHERE user_id = ${userId}
        AND note_id = ${noteId}
      ORDER BY chunk_index ASC
    `;
  }

  async deleteForNote(
    userId: number,
    noteId: number,
  ): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM note_chunks
      WHERE user_id = ${userId}
        AND note_id = ${noteId}
    `;
  }

  private validateInput(input: ReplaceNoteChunksInput): void {
    if (
      !Number.isInteger(input.noteId) ||
      input.noteId <= 0
    ) {
      throw new Error('Invalid noteId.');
    }

    if (
      !Number.isInteger(input.userId) ||
      input.userId <= 0
    ) {
      throw new Error('Invalid userId.');
    }

    const indexes = new Set<number>();

    for (const chunk of input.chunks) {
      if (
        !Number.isInteger(chunk.chunkIndex) ||
        chunk.chunkIndex < 0 ||
        indexes.has(chunk.chunkIndex)
      ) {
        throw new Error('Invalid or duplicate chunkIndex.');
      }

      indexes.add(chunk.chunkIndex);

      if (!chunk.content.trim()) {
        throw new Error('Chunk content cannot be empty.');
      }

      if (chunk.embedding.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `Embedding must contain exactly ${EMBEDDING_DIMENSIONS} dimensions.`,
        );
      }

      if (!chunk.embedding.every(Number.isFinite)) {
        throw new Error('Embedding contains invalid numeric values.');
      }
    }
  }
}

export const createNoteChunkRepository = (
  prisma: PrismaClient,
): NoteChunkRepository => {
  return new PrismaNoteChunkRepository(prisma);
};
