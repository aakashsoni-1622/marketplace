export interface IndexableNote {
  noteId: number;
  userId: number;
  title: string;
  content: string;
  version: number;
  status: 'ACTIVE' | 'ARCHIVED';
}

export interface PersistableChunk {
  chunkIndex: number;
  content: string;
  embedding: number[];
  tokenCount: number;
}

export interface CommitIndexingInput {
  noteId: number;
  userId: number;
  expectedVersion: number;
  chunks: PersistableChunk[];
}

export interface RagIngestionPersistence {
  findOwnedNote(
    userId: number,
    noteId: number,
  ): Promise<IndexableNote | null>;

  markProcessing(
    userId: number,
    noteId: number,
    expectedVersion: number,
  ): Promise<boolean>;

  commitIndexing(
    input: CommitIndexingInput,
  ): Promise<boolean>;

  markFailed(
    userId: number,
    noteId: number,
    expectedVersion: number,
    errorMessage: string,
  ): Promise<void>;
}

export interface RagIngestionResult {
  noteId: number;
  indexedVersion: number;
  totalChunks: number;
  totalTokens: number;
  model: string | null;
}