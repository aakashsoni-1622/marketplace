
export interface RetrievedChunk {
  chunkId: number;
  noteId: number;
  chunkIndex: number;
  content: string;
  noteTitle: string;
  similarity: number;
}

export interface VectorSearchOptions {
  userId: number;
  embedding: number[];
  limit: number;
}

export interface VectorSearchRepository {
  searchSimilar(
    options: VectorSearchOptions,
  ): Promise<RetrievedChunk[]>;
}

export interface RetrievalOptions {
  limit?: number;
}

export interface RetrievalResult {
  query: string;
  results: RetrievedChunk[];
  totalResults: number;
  model: string;
}

export interface KeywordSearchOptions {
  userId: number;
  query: string;
  limit: number;
}

export interface KeywordSearchRepository {
  searchByKeyword(
    options: KeywordSearchOptions,
  ): Promise<RetrievedChunk[]>;
}