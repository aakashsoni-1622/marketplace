import type { PrismaClient } from '../generated/prisma/client.js';

export interface RetrievedKeywordChunk {
  chunkId: number;
  noteId: number;
  chunkIndex: number;
  content: string;
  noteTitle: string;
  similarity: number;
}

export interface KeywordSearchOptions {
  userId: number;
  query: string;
  limit: number;
}

export interface KeywordSearchRepository {
  searchByKeyword(
    options: KeywordSearchOptions,
  ): Promise<RetrievedKeywordChunk[]>;
}

class PrismaNoteKeywordSearchRepository
  implements KeywordSearchRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async searchByKeyword(
    options: KeywordSearchOptions,
  ): Promise<RetrievedKeywordChunk[]> {
    const { userId, query, limit } = options;

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error('Invalid userId');
    }

    if (!query.trim()) {
      throw new Error('Search query cannot be empty');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new Error('Limit must be between 1 and 50');
    }

    return this.prisma.$queryRaw<RetrievedKeywordChunk[]>`
      WITH search_query AS (
        SELECT websearch_to_tsquery(
          'english',
          ${query}
        ) AS query
      ),
      searchable_chunks AS (
        SELECT
          nc.chunk_id,
          nc.note_id,
          nc.chunk_index,
          nc.content,
          n.title,
          (
            setweight(
              to_tsvector('english', coalesce(n.title, '')),
              'A'
            )
            ||
            setweight(
              to_tsvector('english', coalesce(nc.content, '')),
              'B'
            )
          ) AS document
        FROM note_chunks nc
        INNER JOIN notes n
          ON n.note_id = nc.note_id
          AND n.user_id = nc.user_id
        WHERE nc.user_id = ${userId}
          AND n.status = 'ACTIVE'
          AND n.deleted_at IS NULL
          AND n.indexing_status = 'COMPLETED'
          AND n.indexed_version = n.version
      )
      SELECT
        sc.chunk_id AS "chunkId",
        sc.note_id AS "noteId",
        sc.chunk_index AS "chunkIndex",
        sc.content AS "content",
        sc.title AS "noteTitle",
        ts_rank_cd(sc.document, sq.query)::float8 AS "similarity"
      FROM searchable_chunks sc
      CROSS JOIN search_query sq
      WHERE sc.document @@ sq.query
      ORDER BY ts_rank_cd(sc.document, sq.query) DESC
      LIMIT ${limit}
    `;
  }
}

export const createNoteKeywordSearchRepository = (
  prisma: PrismaClient,
): KeywordSearchRepository =>
  new PrismaNoteKeywordSearchRepository(prisma);