
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../../../../../.env') });
import assert from 'node:assert/strict';

const { aiProvider } = await import('../../index.js');

import { EmbeddingService } from './embedding.service.js';

const embeddingService = new EmbeddingService(aiProvider);

async function testEmbeddingService() {
  // Test 1: Single text
  const singleResult = await embeddingService.embedText(
    'PostgreSQL uses B-tree indexes to improve query performance.',
  );

  assert.equal(singleResult.embedding.length, 1536);
  assert.ok(singleResult.tokenCount > 0);
  assert.ok(singleResult.model.length > 0);

  console.log('Test 1 passed: Single embedding generated');
  console.log('Model:', singleResult.model);
  console.log('Dimensions:', singleResult.embedding.length);

  // Test 2: Multiple texts
  const texts = [
    'PostgreSQL uses B-tree indexes.',
    'Vector databases support semantic search.',
    'LangGraph helps build agentic workflows.',
  ];

  const batchResult = await embeddingService.embedTexts(texts);

  assert.equal(batchResult.totalTexts, 3);
  assert.equal(batchResult.embeddings.length, 3);

  for (const item of batchResult.embeddings) {
    assert.equal(item.embedding.length, 1536);
    assert.ok(item.tokenCount > 0);
  }

  console.log('\nTest 2 passed: Batch embeddings generated');
  console.log('Total texts:', batchResult.totalTexts);
  console.log('Total tokens:', batchResult.totalTokens);

  // Test 3: Preserve text ordering
  assert.equal(batchResult.embeddings[0]?.text, texts[0]);
  assert.equal(batchResult.embeddings[1]?.text, texts[1]);
  assert.equal(batchResult.embeddings[2]?.text, texts[2]);

  console.log('\nTest 3 passed: Text ordering preserved');

  // Test 4: Empty input
  await assert.rejects(
    () => embeddingService.embedText('   '),
  );

  console.log('\nTest 4 passed: Empty text rejected');

  // Test 5: Invalid batch
  await assert.rejects(
    () => embeddingService.embedTexts([]),
  );

  console.log('\nTest 5 passed: Empty batch rejected');

  console.log('\nAll embedding tests passed!');
}

testEmbeddingService().catch((error) => {
  console.error('Embedding tests failed:', error);
  process.exitCode = 1;
});
