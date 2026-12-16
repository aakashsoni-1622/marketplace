export interface IndexableNote {
  noteId: number;
  userId: number;
  title: string;
  content: string;
  version: number;
  indexedVersion: number | null;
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
  leaseToken: string;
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
    leaseToken: string,
  ): Promise<boolean>;

  renewProcessingLease(
    userId: number,
    noteId: number,
    expectedVersion: number,
    leaseToken: string,
  ): Promise<boolean>;

  commitIndexing(
    input: CommitIndexingInput,
  ): Promise<boolean>;

  markFailed(
    userId: number,
    noteId: number,
    expectedVersion: number,
    leaseToken: string,
    error: string,
  ): Promise<void>;
}

export interface RagIngestionResult {
  noteId: number;
  indexedVersion: number;
  totalChunks: number;
  totalTokens: number;
  model: string | null;
}

export type RagIngestionOutcome =
  | {
      status: 'COMPLETED';
      result: RagIngestionResult;
    }
  | {
      status: 'ALREADY_INDEXED';
      noteId: number;
      indexedVersion: number;
    }
  | {
      status: 'SKIPPED';
      noteId: number;
      reason:
        | 'NOTE_NOT_FOUND'
        | 'STALE_VERSION'
        | 'ALREADY_PROCESSING'
        | 'OWNERSHIP_LOST';
    };