
import type { PrismaClient } from '../generated/prisma/client.js';

import type {
  VectorSearchOptions,
  RetrievedChunk,
  VectorSearchRepository,
} from '@marketplace/ai';

const EMBEDDING_DIMENSIONS = 1536;

class PrismaNoteVectorSearchRepository
  implements VectorSearchRepository {

  constructor(
    private readonly prisma: PrismaClient,
  ) {}

  async searchSimilar(
    options: VectorSearchOptions,
  ): Promise<RetrievedChunk[]> {
    this.validateOptions(options);

    const vectorValue =
      `[${options.embedding.join(',')}]`;

    const results = await this.prisma.$queryRaw<
      RetrievedChunk[]
    >`
      SELECT
        nc.chunk_id AS "chunkId",
        nc.note_id AS "noteId",
        nc.chunk_index AS "chunkIndex",
        nc.content AS "content",
        n.title AS "noteTitle",
        (
          1 - (nc.embedding <=> ${vectorValue}::vector)
        )::float8 AS "similarity"
      FROM note_chunks nc
      INNER JOIN notes n
        ON n.note_id = nc.note_id
       AND n.user_id = nc.user_id
      WHERE nc.user_id = ${options.userId}
        AND n.status = 'ACTIVE'
        AND n.deleted_at IS NULL
        AND n.indexing_status = 'COMPLETED'
        AND n.indexed_version = n.version
      ORDER BY nc.embedding <=> ${vectorValue}::vector
      LIMIT ${options.limit}
    `;

    return results;
  }

  private validateOptions(
    options: VectorSearchOptions,
  ): void {
    if (
      !Number.isInteger(options.userId) ||
      options.userId <= 0
    ) {
      throw new Error('Invalid userId.');
    }

    if (
      options.embedding.length !== EMBEDDING_DIMENSIONS ||
      !options.embedding.every(Number.isFinite)
    ) {
      throw new Error('Invalid embedding vector.');
    }

    if (
      !Number.isInteger(options.limit) ||
      options.limit < 1 ||
      options.limit > 20
    ) {
      throw new Error('Invalid search limit.');
    }
  }
}

export const createNoteVectorSearchRepository = (
  prisma: PrismaClient,
): VectorSearchRepository => {
  return new PrismaNoteVectorSearchRepository(prisma);
};
