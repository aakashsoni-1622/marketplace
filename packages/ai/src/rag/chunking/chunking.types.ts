
export interface TextChunk {
  chunkIndex: number;
  content: string;
  startOffset: number;
  endOffset: number;
}

export interface ChunkingOptions {
  maxChunkSize?: number;
  chunkOverlap?: number;
  minChunkSize?: number;
}

export interface ChunkingResult {
  chunks: TextChunk[];
  totalChunks: number;
  totalCharacters: number;
}
