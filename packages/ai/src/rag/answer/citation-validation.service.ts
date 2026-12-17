import type {
  RagAnswerResult,
  RagSource,
} from './answer.types.js';

export class CitationValidationService {
  validate(input: {
    question: string;
    answer: string;
    citedSourceNumbers: number[];
    insufficientContext: boolean;
    model: string;
    retrievedChunks: number;
    sources: RagSource[];
  }): RagAnswerResult {
    const validSourceNumbers = new Set(
      input.sources.map((source) => source.sourceNumber),
    );

    const citedNumbers = [
      ...new Set(input.citedSourceNumbers),
    ].filter((number) => validSourceNumbers.has(number));

    const citations = citedNumbers.map((number) => {
      const source = input.sources.find(
        (item) => item.sourceNumber === number,
      );

      if (!source) {
        throw new Error(`Invalid citation source: ${number}`);
      }

      const chunk = source.chunk;

      return {
        sourceNumber: number,
        noteId: chunk.noteId,
        chunkId: chunk.chunkId,
        chunkIndex: chunk.chunkIndex,
        title: chunk.noteTitle,
        excerpt: chunk.content,
      };
    });

    return {
      question: input.question,
      answer: input.answer,
      citations,
      insufficientContext: input.insufficientContext,
      metadata: {
        model: input.model,
        retrievedChunks: input.retrievedChunks,
      },
    };
  }
}