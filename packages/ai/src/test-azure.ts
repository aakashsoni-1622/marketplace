
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../../../.env') });

const { aiProvider } = await import('./index.js');

const testAzureOpenAI = async (): Promise<void> => {
  console.log('Testing Azure OpenAI chat...');

  const chatResult = await aiProvider.chatCompletion({
    messages: [
      {
        role: 'system',
        content: 'You are MemoMind, a personal AI memory assistant.',
      },
      {
        role: 'user',
        content: 'Explain RAG in two simple sentences.',
      },
    ],
    temperature: 0.3,
    maxCompletionTokens: 150,
  });

  console.log('\nChat response:');
  console.log(chatResult.content);
  console.log('Chat usage:', chatResult.usage);

  console.log('\nTesting Azure OpenAI embeddings...');

  const embeddingResult = await aiProvider.createEmbedding(
    'MemoMind is a personal AI memory assistant.',
  );

  console.log('Embedding model:', embeddingResult.model);
  console.log('Vector dimensions:', embeddingResult.embedding.length);
  console.log('First five values:', embeddingResult.embedding.slice(0, 5));
};

testAzureOpenAI().catch((error: unknown) => {
  console.error('Azure OpenAI test failed:', error);
  process.exitCode = 1;
});
