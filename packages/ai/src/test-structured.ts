

import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../../../.env') });

const { aiProvider } = await import('./index.js');

import { z } from 'zod';

const memorySchema = z.object({
  category: z.enum([
    'TECHNICAL',
    'PERSONAL',
    'WORK',
  ]),

  title: z.string(),

  summary: z.string(),

  keywords: z.array(z.string()),
});

const testStructuredGeneration = async (): Promise<void> => {
  console.log('Testing Azure structured generation...');

  const result = await aiProvider.generateStructured({
    schema: memorySchema,
    schemaName: 'memory_extraction',

    temperature: 0.2,
    maxCompletionTokens: 300,

    messages: [
      {
        role: 'system',
        content: `
          You are MemoMind, a personal memory assistant.
          Extract structured information from user messages.
          Return only information supported by the user's message.
        `,
      },
      {
        role: 'user',
        content: `
          I learned that PostgreSQL uses indexes to speed up
          database queries. I also learned about B-tree indexes.
        `,
      },
    ],
  });

  console.log('\nStructured result:');
  console.dir(result.data, { depth: null });

  console.log('\nModel:', result.model);
  console.log('Usage:', result.usage);
};

testStructuredGeneration().catch((error: unknown) => {
  console.error('Structured generation failed:', error);
  process.exitCode = 1;
});
