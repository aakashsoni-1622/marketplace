
import { CHUNKING_CONFIG } from './chunking.config.js';

import type {
  ChunkingOptions,
  ChunkingResult,
  TextChunk,
} from './chunking.types.js';

export class TextChunkingService {
  chunk(
    text: string,
    options: ChunkingOptions = {},
  ): ChunkingResult {
    const normalizedText = text.trim();

    const maxChunkSize =
      options.maxChunkSize ?? CHUNKING_CONFIG.maxChunkSize;

    const chunkOverlap =
      options.chunkOverlap ?? CHUNKING_CONFIG.chunkOverlap;

    const minChunkSize =
      options.minChunkSize ?? CHUNKING_CONFIG.minChunkSize;

    this.validateOptions(maxChunkSize, chunkOverlap, minChunkSize);

    if (!normalizedText) {
      return {
        chunks: [],
        totalChunks: 0,
        totalCharacters: 0,
      };
    }

    const chunks: TextChunk[] = [];

    let start = 0;

    while (start < normalizedText.length) {
      const hardEnd = Math.min(
        start + maxChunkSize,
        normalizedText.length,
      );

      let end = hardEnd;

      if (hardEnd < normalizedText.length) {
        end = this.findBestBoundary(
          normalizedText,
          start,
          hardEnd,
          minChunkSize,
        );
      }

      const rawContent = normalizedText.slice(start, end);

      const leadingWhitespace = rawContent.length -
        rawContent.trimStart().length;

      const content = rawContent.trim();

      const actualStart = start + leadingWhitespace;
      const actualEnd = actualStart + content.length;

      if (content) {
        chunks.push({
          chunkIndex: chunks.length,
          content,
          startOffset: actualStart,
          endOffset: actualEnd,
        });
      }

      if (end >= normalizedText.length) {
        break;
      }

      // Start the next chunk with overlapping context.
      const nextStart = Math.max(
        start + 1,
        end - chunkOverlap,
      );

      start = this.moveToNextWord(normalizedText, nextStart);
    }

    return {
      chunks,
      totalChunks: chunks.length,
      totalCharacters: normalizedText.length,
    };
  }

  private findBestBoundary(
    text: string,
    start: number,
    hardEnd: number,
    minChunkSize: number,
  ): number {
    const minimumEnd = Math.min(
      start + minChunkSize,
      hardEnd,
    );

    const window = text.slice(start, hardEnd);

    // Prefer paragraph boundaries.
    const paragraphBoundary = this.findLastBoundary(
      window,
      /\n\s*\n/g,
    );

    if (paragraphBoundary >= minimumEnd - start) {
      return start + paragraphBoundary;
    }

    // Next prefer sentence boundaries.
    const sentenceBoundary = this.findLastBoundary(
      window,
      /[.!?](?:["')\]]*)\s+/g,
    );

    if (sentenceBoundary >= minimumEnd - start) {
      return start + sentenceBoundary;
    }

    // Finally, avoid splitting words.
    const wordBoundary = window.lastIndexOf(' ');

    if (wordBoundary >= minimumEnd - start) {
      return start + wordBoundary;
    }

    // Very long words or strings may need a hard split.
    return hardEnd;
  }

  private findLastBoundary(
    text: string,
    pattern: RegExp,
  ): number {
    let lastBoundary = -1;

    for (const match of text.matchAll(pattern)) {
      lastBoundary = match.index! + match[0].length;
    }

    return lastBoundary;
  }

  private moveToNextWord(
    text: string,
    position: number,
  ): number {
    while (
      position < text.length &&
      /\s/.test(text[position]!)
    ) {
      position++;
    }

    return position;
  }

  private validateOptions(
    maxChunkSize: number,
    chunkOverlap: number,
    minChunkSize: number,
  ): void {
    if (!Number.isInteger(maxChunkSize) || maxChunkSize < 1) {
      throw new Error('maxChunkSize must be a positive integer.');
    }

    if (
      !Number.isInteger(chunkOverlap) ||
      chunkOverlap < 0 ||
      chunkOverlap >= maxChunkSize
    ) {
      throw new Error(
        'chunkOverlap must be a non-negative integer smaller than maxChunkSize.',
      );
    }

    if (
      !Number.isInteger(minChunkSize) ||
      minChunkSize < 1 ||
      minChunkSize > maxChunkSize
    ) {
      throw new Error(
        'minChunkSize must be between 1 and maxChunkSize.',
      );
    }
  }
}
