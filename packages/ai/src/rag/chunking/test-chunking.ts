
import assert from 'node:assert/strict';

import { TextChunkingService } from './chunking.service.js';

const chunkingService = new TextChunkingService();

// Test 1: Empty input
const emptyResult = chunkingService.chunk('   ');

assert.equal(emptyResult.totalChunks, 0);

console.log('Test 1 passed: Empty input');

// Test 2: Short text
const shortText =
  'PostgreSQL uses B-tree indexes to improve query performance.';

const shortResult = chunkingService.chunk(shortText);

assert.equal(shortResult.totalChunks, 1);
assert.equal(shortResult.chunks[0]?.content, shortText);

console.log('Test 2 passed: Short text');

// Test 3: Long text with multiple paragraphs
const longText = Array.from(
  { length: 20 },
  (_, index) =>
    `Paragraph ${index + 1}: PostgreSQL uses indexes to improve database query performance. ` +
    'Indexes help retrieve records efficiently without scanning the entire table.',
).join('\n\n');

const longResult = chunkingService.chunk(longText, {
  maxChunkSize: 300,
  chunkOverlap: 50,
  minChunkSize: 100,
});

assert.ok(longResult.totalChunks > 1);

for (const chunk of longResult.chunks) {
  assert.ok(chunk.content.length <= 300);
  assert.ok(chunk.content.length > 0);
  assert.ok(chunk.startOffset < chunk.endOffset);
}

assert.deepEqual(
  longResult.chunks.map((chunk) => chunk.chunkIndex),
  longResult.chunks.map((_, index) => index),
);

console.log('Test 3 passed: Long text chunking');

// Test 4: Invalid configuration
assert.throws(
  () =>
    chunkingService.chunk('Some text', {
      maxChunkSize: 100,
      chunkOverlap: 100,
    }),
);

console.log('Test 4 passed: Invalid configuration');

console.log('\nAll chunking tests passed!');
