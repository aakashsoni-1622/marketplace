export interface EmbeddedText {
  index: number;
  text: string;
  embedding: number[];
  model: string;
  tokenCount: number;
}

export interface EmbeddingBatchResult {
  embeddings: EmbeddedText[];
  totalTexts: number;
  totalTokens: number;
  model: string;
}