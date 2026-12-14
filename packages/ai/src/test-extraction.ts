import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(here, '../../../.env') });

const { aiProvider } = await import('./index.js');

import { CaptureExtractionService } from './extraction/extraction.service.js';

const extractionService = new CaptureExtractionService(aiProvider);

const testExtraction = async (): Promise<void> => {
  console.log('Testing MemoMind capture extraction...');

  const result = await extractionService.extract({
    text: `
      Remind me to study tomorrow.
    `,
    timezone: 'Asia/Kolkata',
  });

  console.log('\nExtraction result:');

  console.dir(result.extraction, {
    depth: null,
  });

  console.log('\nModel:', result.model);
  console.log('Usage:', result.usage);
};

testExtraction().catch((error: unknown) => {
  console.error('Extraction test failed:', error);
  process.exitCode = 1;
});
